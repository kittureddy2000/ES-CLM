import json
import logging
from celery import shared_task
from django.conf import settings
from django.utils import timezone
from datetime import timedelta

logger = logging.getLogger(__name__)


@shared_task
def extract_contract_details_task(contract_id):
    """Extract text from documents, generate AI summary and embedding."""
    from .models import Contract, Document
    from .extraction import extract_text_from_file

    try:
        contract = Contract.objects.get(id=contract_id)
        doc = contract.documents.order_by('-version').first()
        if not doc:
            return "No documents to process"

        # Step 1: Extract text if not already done
        if not doc.extracted_text and doc.file:
            try:
                extracted = extract_text_from_file(doc.file)
                if extracted:
                    doc.extracted_text = extracted
                    doc.save()
            except Exception as e:
                logger.warning(f"Text extraction failed: {e}")

        if not doc.extracted_text:
            return "No text to extract from"

        # Step 2: Generate AI summary
        try:
            from langchain_google_vertexai import VertexAI, VertexAIEmbeddings

            llm = VertexAI(
                model_name="gemini-1.5-pro",
                project=settings.VERTEX_AI_PROJECT,
                location=settings.VERTEX_AI_LOCATION
            )

            prompt = f"""
            Analyze the following contract text and provide a concise summary of its main purpose,
            key obligations, and crucial dates. Format as plain text.

            Contract Text:
            {doc.extracted_text[:15000]}
            """

            summary = llm.invoke(prompt)
            contract.summary = summary

            # Step 3: Generate embedding for semantic search
            embeddings = VertexAIEmbeddings(model_name="textembedding-gecko@003")
            vector = embeddings.embed_query(summary)
            contract.embedding = vector

            contract.save()

            # Step 4: Trigger clause analysis
            analyze_contract_clauses_task.delay(str(contract_id))

            return f"Successfully processed contract {contract_id}"

        except Exception as e:
            logger.error(f"AI processing failed for contract {contract_id}: {e}")
            # Save any text extraction that was done even if AI fails
            return f"Text extracted but AI processing failed: {e}"

    except Exception as e:
        logger.error(f"Error processing contract {contract_id}: {str(e)}")
        raise


@shared_task
def analyze_contract_clauses_task(contract_id):
    """Use AI to detect clauses and assess risk in a contract."""
    from .models import Contract
    from .risk_models import ContractClause

    try:
        contract = Contract.objects.get(id=contract_id)
        doc = contract.documents.order_by('-version').first()

        text = doc.extracted_text if doc and doc.extracted_text else contract.summary
        if not text:
            return "No text available for clause analysis"

        try:
            from langchain_google_vertexai import VertexAI

            llm = VertexAI(
                model_name="gemini-1.5-pro",
                project=settings.VERTEX_AI_PROJECT,
                location=settings.VERTEX_AI_LOCATION
            )

            prompt = f"""Analyze the following contract text and identify key clauses.
For each clause found, provide:
- clause_type: one of [indemnification, limitation_of_liability, termination, confidentiality, ip_rights, payment_terms, governing_law, force_majeure, non_compete, data_protection, warranties, dispute_resolution, insurance, other]
- title: short title for the clause
- text: the relevant text snippet (max 500 chars)
- risk_level: one of [low, medium, high, critical]
- risk_explanation: brief explanation of the risk

Also provide an overall risk_score (0-100) and risk_summary.

Return ONLY valid JSON in this exact format:
{{
  "clauses": [
    {{
      "clause_type": "...",
      "title": "...",
      "text": "...",
      "risk_level": "...",
      "risk_explanation": "..."
    }}
  ],
  "risk_score": 0,
  "risk_summary": "..."
}}

Contract Text:
{text[:15000]}"""

            response = llm.invoke(prompt)

            # Parse JSON from response
            response_text = response.strip()
            if response_text.startswith('```'):
                response_text = response_text.split('\n', 1)[1].rsplit('```', 1)[0]

            data = json.loads(response_text)

            # Clear existing clauses
            ContractClause.objects.filter(contract=contract).delete()

            # Create clause records
            for clause_data in data.get('clauses', []):
                ContractClause.objects.create(
                    contract=contract,
                    clause_type=clause_data.get('clause_type', 'other'),
                    title=clause_data.get('title', ''),
                    text=clause_data.get('text', ''),
                    risk_level=clause_data.get('risk_level', 'low'),
                    risk_explanation=clause_data.get('risk_explanation', ''),
                )

            # Update contract risk score
            contract.risk_score = data.get('risk_score', 0)
            contract.risk_summary = data.get('risk_summary', '')
            contract.save()

            return f"Clause analysis complete for contract {contract_id}"

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI clause response: {e}")
            return f"Clause analysis JSON parse error: {e}"
        except Exception as e:
            logger.error(f"AI clause analysis failed: {e}")
            return f"Clause analysis failed: {e}"

    except Exception as e:
        logger.error(f"Error analyzing clauses for contract {contract_id}: {e}")
        raise


@shared_task
def process_daily_reminders():
    """Check for reminders due today and send notifications."""
    from .obligation_models import Reminder
    from .notification_utils import create_notification

    today = timezone.now().date()
    pending_reminders = Reminder.objects.filter(trigger_date__lte=today, is_sent=False)

    sent_count = 0
    for reminder in pending_reminders:
        assignee = reminder.obligation.assignee
        if assignee:
            create_notification(
                user=assignee,
                notification_type='obligation_due',
                title=f"Obligation due: {reminder.obligation.title}",
                message=f"Due on {reminder.obligation.due_date}",
                contract=reminder.obligation.contract,
            )

        reminder.is_sent = True
        reminder.save()
        sent_count += 1

    return f"Processed {sent_count} reminders"


@shared_task
def check_contract_expirations():
    """Check for contracts expiring soon and create notifications."""
    from .models import Contract
    from .notification_utils import create_notification

    today = timezone.now().date()
    warning_period = today + timedelta(days=30)

    expiring = Contract.objects.filter(
        expiration_date__gte=today,
        expiration_date__lte=warning_period,
        status__in=['approved', 'executed'],
    ).select_related('owner')

    count = 0
    for contract in expiring:
        if contract.owner:
            create_notification(
                user=contract.owner,
                notification_type='contract_expiring',
                title=f"Contract '{contract.title}' expires on {contract.expiration_date}",
                contract=contract,
            )
            count += 1

    return f"Sent {count} expiration alerts"


@shared_task
def check_renewal_alerts():
    """Check for contracts with upcoming renewal dates."""
    from .models import Contract
    from .notification_utils import create_notification

    today = timezone.now().date()

    renewals = Contract.objects.filter(
        renewal_date__isnull=False,
        status__in=['approved', 'executed'],
    ).select_related('owner')

    count = 0
    for contract in renewals:
        notice_days = contract.renewal_notice_days or 30
        notice_date = contract.renewal_date - timedelta(days=notice_days)

        if notice_date <= today <= contract.renewal_date and contract.owner:
            create_notification(
                user=contract.owner,
                notification_type='renewal_upcoming',
                title=f"Contract '{contract.title}' renewal due on {contract.renewal_date}",
                message=f"{'Auto-renewal enabled' if contract.auto_renew else 'Manual renewal required'}",
                contract=contract,
            )
            count += 1

    return f"Sent {count} renewal alerts"


@shared_task
def check_sla_breaches():
    """Check for workflow steps that have breached their SLA deadline."""
    from .workflow_models import WorkflowStep
    from .notification_utils import create_notification

    now = timezone.now()
    breached_steps = WorkflowStep.objects.filter(
        status='pending',
        sla_deadline__isnull=False,
        sla_deadline__lt=now,
    ).select_related('workflow__contract', 'workflow__contract__owner')

    count = 0
    for step in breached_steps:
        contract = step.workflow.contract
        if contract.owner:
            create_notification(
                user=contract.owner,
                notification_type='approval_required',
                title=f"SLA breached: Step {step.sequence} on '{contract.title}' is overdue",
                message=f"Approval step {step.sequence} ({step.role_required}) has exceeded its SLA deadline.",
                contract=contract,
            )
            count += 1

    return f"Found {count} SLA breaches"
