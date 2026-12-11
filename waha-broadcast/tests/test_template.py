from pathlib import Path

from broadcast.template import load_template, render_message

TEMPLATE = Path(__file__).resolve().parents[1] / "templates" / "message.en.txt"


def test_real_template_has_no_name_and_starts_with_hello():
    text = load_template(TEMPLATE)
    named = render_message(text, "Amina Karim")
    empty = render_message(text, "   ")
    # Номер мог сменить владельца: имя из базы в текст не попадает.
    assert named.startswith("Hello!\n")
    assert "Amina" not in named
    assert empty.startswith("Hello!")
    assert "{name}" not in named
    assert "{name}" not in empty
    assert "\r" not in named
