
import pymupdf
import re


def validate_pdf(pdf_data: bytes) -> None:
    """Validate the uploaded PDF data."""

    if not pdf_data:
        raise ValueError("The uploaded PDF is empty.")

    if not pdf_data.startswith(b"%PDF-"):
        raise ValueError("Invalid PDF file.")

    try:
        with pymupdf.open(stream=pdf_data, filetype="pdf") as document:
            if document.is_encrypted:
                raise ValueError("Password-protected PDFs are not supported.")

            if len(document) == 0:
                raise ValueError("The PDF contains no pages.")

    except ValueError:
        raise
    except Exception as error:
        raise ValueError("The PDF file is corrupted or unreadable.") from error


def clean_extracted_text(text: str) -> str:
    """Normalize extracted resume text without removing useful information."""

    text = text.replace("\x00", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n[ \t]*\n+", "\n\n", text)

    return text.strip()


def extract_text_from_pdf(pdf_data: bytes) -> str:
    """Extract and clean text from every page of a PDF resume."""

    validate_pdf(pdf_data)

    try:
        with pymupdf.open(stream=pdf_data, filetype="pdf") as document:
            page_text = [
                page.get_text("text")
                for page in document
            ]

        extracted_text = "\n".join(page_text)
        cleaned_text = clean_extracted_text(extracted_text)

        if not cleaned_text:
            raise ValueError(
                "No readable text found. The PDF may be scanned and require OCR."
            )

        return cleaned_text

    except ValueError:
        raise
    except Exception as error:
        raise ValueError("Unable to extract text from the PDF.") from error


def test_resume_parser() -> None:
    """Run self-contained tests for PDF validation and text cleaning."""

    test_cases = [
        (
            "Empty PDF",
            lambda: validate_pdf(b""),
            "The uploaded PDF is empty."
        ),
        (
            "Invalid PDF",
            lambda: validate_pdf(b"Not a PDF"),
            "Invalid PDF file."
        ),
        (
            "Text cleaning",
            lambda: clean_extracted_text(" Java   Python \n\n\n SQL "),
            "Java Python \n\n SQL"
        )
    ]

    passed = 0
    failed = 0

    for test_name, operation, expected in test_cases:
        try:
            actual = operation()
            result = actual == expected
        except ValueError as error:
            result = str(error) == expected

        if result:
            print(f"PASSED: {test_name}")
            passed += 1
        else:
            print(f"FAILED: {test_name}")
            failed += 1

    print(f"\nTotal tests: {passed + failed}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
