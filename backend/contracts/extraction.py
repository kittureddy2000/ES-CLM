import logging
import os
import tempfile

logger = logging.getLogger(__name__)


def extract_text_from_file(file_field) -> str:
    """Extract text from an uploaded file (PDF or DOCX)."""
    filename = file_field.name.lower()

    try:
        if filename.endswith('.pdf'):
            return _extract_pdf(file_field)
        elif filename.endswith('.docx'):
            return _extract_docx(file_field)
        elif filename.endswith('.doc'):
            logger.warning("Legacy .doc format not supported, skipping extraction")
            return ''
        elif filename.endswith('.txt'):
            file_field.seek(0)
            return file_field.read().decode('utf-8', errors='ignore')
        else:
            logger.warning(f"Unsupported file type: {filename}")
            return ''
    except Exception as e:
        logger.error(f"Failed to extract text from {filename}: {e}")
        return ''


def _extract_pdf(file_field) -> str:
    """Extract text from a PDF file using pdfplumber, with OCR fallback for scanned docs."""
    try:
        import pdfplumber
    except ImportError:
        logger.error("pdfplumber not installed. Install with: pip install pdfplumber")
        return ''

    file_field.seek(0)
    with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp:
        for chunk in file_field.chunks():
            tmp.write(chunk)
        tmp_path = tmp.name

    try:
        text_parts = []
        with pdfplumber.open(tmp_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)

        combined = '\n\n'.join(text_parts)

        # If very little text was extracted, try OCR as fallback
        if len(combined.strip()) < 50:
            ocr_text = _ocr_pdf(tmp_path)
            if ocr_text and len(ocr_text) > len(combined):
                return ocr_text

        return combined
    finally:
        os.unlink(tmp_path)


def _ocr_pdf(file_path: str) -> str:
    """OCR a scanned PDF using Google Cloud Vision API (if available)."""
    try:
        from google.cloud import vision
        client = vision.ImageAnnotatorClient()

        with open(file_path, 'rb') as f:
            content = f.read()

        # Use document text detection for better results
        image = vision.Image(content=content)
        response = client.document_text_detection(image=image)

        if response.full_text_annotation:
            return response.full_text_annotation.text

        return ''
    except ImportError:
        logger.info("google-cloud-vision not installed, skipping OCR")
        return ''
    except Exception as e:
        logger.warning(f"OCR failed: {e}")
        return ''


def _extract_docx(file_field) -> str:
    """Extract text from a DOCX file using python-docx."""
    try:
        from docx import Document as DocxDocument
    except ImportError:
        logger.error("python-docx not installed. Install with: pip install python-docx")
        return ''

    file_field.seek(0)
    with tempfile.NamedTemporaryFile(suffix='.docx', delete=False) as tmp:
        for chunk in file_field.chunks():
            tmp.write(chunk)
        tmp_path = tmp.name

    try:
        doc = DocxDocument(tmp_path)
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return '\n\n'.join(paragraphs)
    finally:
        os.unlink(tmp_path)
