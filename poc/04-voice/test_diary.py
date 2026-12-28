from datetime import timedelta

from diary import Diary, today

T = str(today() + timedelta(days=1))


def test_rules(tmp_path):
    d = Diary.fresh(tmp_path / "d.json")
    d.customer_spoke()
    assert "error" in d.book(T, "17:30", "יוסי")            # never offered
    if (today() + timedelta(days=1)).weekday() == 5:
        return
    assert d.check(T, "17:00")["offer"] == {"time": "17:30", "say": "חמש וחצי אחר הצהריים"}
    assert "error" in d.book(T, "17:30", "יוסי")            # offered, customer has not answered
    d.customer_spoke()
    assert "error" in d.book(T, "17:00", "יוסי")            # taken, never offered
    assert "error" in d.book(T, "17:30", " ")               # no name
    assert d.book(T, "17:30", "יוסי")["booked"]
    assert "error" in d.book(T, "17:30", "דני")             # double booking
    assert "error" in d.check(str(today()))
    assert "error" in d.check("מחר")
