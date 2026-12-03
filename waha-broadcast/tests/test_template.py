from pathlib import Path

from broadcast.template import load_template, render_message

TEMPLATE = Path(__file__).resolve().parents[1] / "templates" / "message.en.txt"


def test_real_template_inserts_name_or_starts_with_hello():
    text = load_template(TEMPLATE)
    named = render_message(text, "Amina Karim")
    empty = render_message(text, "   ")
    assert named.startswith("Hello, Amina Karim!")
    assert empty.startswith("Hello!")
    assert "{name}" not in named
    assert "{name}" not in empty
