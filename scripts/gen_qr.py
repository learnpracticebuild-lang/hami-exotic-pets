"""Generate QR code for the deployed site."""
import qrcode
from pathlib import Path
from qrcode.constants import ERROR_CORRECT_H

URL = "https://learnpracticebuild-lang.github.io/hami-exotic-pets/"
OUT = Path(__file__).resolve().parent.parent / "qrcode.png"

qr = qrcode.QRCode(
    version=None,
    error_correction=ERROR_CORRECT_H,
    box_size=18,
    border=4,
)
qr.add_data(URL)
qr.make(fit=True)
img = qr.make_image(fill_color="#2D3047", back_color="#FFF8E7")
img.save(OUT)
print(f"Saved: {OUT}  ({OUT.stat().st_size} bytes)")
print(f"URL:   {URL}")
