"""Tests for the pure calculations."""

from datetime import date, datetime

import pytest

from custom_components.seasonal_effects.const import COUNTRY_GENERIC, COUNTRY_NL
from custom_components.seasonal_effects.logic import (
    easter_sunday,
    kings_day,
    season,
    snow_for,
    theme_for,
    weather_for,
)


@pytest.mark.parametrize(
    ("year", "expected"),
    [(2024, date(2024, 3, 31)), (2025, date(2025, 4, 20)), (2026, date(2026, 4, 5)),
     (2027, date(2027, 3, 28)), (2038, date(2038, 4, 25))],
)
def test_easter(year, expected):
    assert easter_sunday(year) == expected


def test_kings_day_moves_from_sunday():
    assert kings_day(2025) == date(2025, 4, 26)  # 27 April 2025 is a Sunday
    assert kings_day(2026) == date(2026, 4, 27)


@pytest.mark.parametrize(
    ("moment", "expected"),
    [
        (datetime(2026, 12, 31, 17, 59), "none"),
        (datetime(2026, 12, 31, 18, 0), "new_year"),
        (datetime(2027, 1, 1, 0, 59), "new_year"),
        (datetime(2027, 1, 1, 1, 0), "none"),
        (datetime(2026, 11, 15, 12), "sinterklaas"),
        (datetime(2026, 12, 5, 12), "sinterklaas"),
        (datetime(2026, 12, 6, 12), "christmas"),
        (datetime(2026, 12, 26, 12), "christmas"),
        (datetime(2026, 4, 27, 12), "kings_day"),
        (datetime(2026, 4, 5, 12), "easter"),
        (datetime(2026, 4, 6, 12), "easter"),
        (datetime(2026, 2, 15, 12), "carnival"),
        (datetime(2026, 2, 17, 12), "carnival"),
        (datetime(2026, 2, 18, 12), "none"),
        (datetime(2026, 2, 14, 12), "valentine"),
        (datetime(2026, 5, 5, 12), "liberation_day"),
        (datetime(2026, 5, 10, 12), "mothers_day"),
        (datetime(2026, 6, 21, 12), "fathers_day"),
        (datetime(2026, 10, 31, 12), "halloween"),
        (datetime(2026, 11, 11, 15, 59), "none"),
        (datetime(2026, 11, 11, 16, 0), "st_martin"),
        (datetime(2026, 11, 11, 21, 0), "none"),
    ],
)
def test_theme_nl(moment, expected):
    assert theme_for(moment, COUNTRY_NL) == expected


def test_theme_generic():
    assert theme_for(datetime(2026, 12, 1, 12), COUNTRY_GENERIC) == "christmas"
    assert theme_for(datetime(2026, 11, 20, 12), COUNTRY_GENERIC) == "none"
    assert theme_for(datetime(2026, 4, 27, 12), COUNTRY_GENERIC) == "none"
    assert theme_for(datetime(2026, 5, 10, 12), COUNTRY_GENERIC) == "none"


def test_birthday_wins_but_not_over_new_year():
    assert theme_for(datetime(2026, 12, 10, 12), COUNTRY_NL, birthday=True) == "birthday"
    assert theme_for(datetime(2026, 12, 31, 20), COUNTRY_NL, birthday=True) == "new_year"


def test_disabled_theme_is_skipped():
    assert theme_for(datetime(2026, 12, 10, 12), COUNTRY_NL, enabled=["halloween"]) == "none"
    assert (
        theme_for(datetime(2026, 12, 10, 12), COUNTRY_NL, enabled=["christmas"], birthday=True)
        == "christmas"
    )


def test_season():
    assert season(date(2026, 12, 21)) == "winter"
    assert season(date(2026, 12, 20)) == "autumn"
    assert season(date(2026, 7, 1)) == "summer"
    assert season(date(2026, 7, 1), southern=True) == "winter"


def test_snow():
    args = (4.0, 6.0)
    assert snow_for(False, "summer", "snowy", -5, *args) is False
    assert snow_for(False, "winter", "snowy", 10, *args) is True
    assert snow_for(False, "winter", "cloudy", 3.9, *args) is True
    assert snow_for(True, "winter", "cloudy", 5, *args) is True  # keeps its state in between
    assert snow_for(False, "winter", "cloudy", 5, *args) is False
    assert snow_for(True, "winter", "cloudy", 6.1, *args) is False
    assert snow_for(True, "autumn", "cloudy", None, *args) is True


def test_weather():
    assert weather_for("lightning-rainy", "summer", 0, 0, 30) == "thunder"
    assert weather_for("pouring", "summer", 0, 0, 30) == "rain"
    assert weather_for("pouring", "summer", 0, 0, 30, rain=False) == "none"
    assert weather_for("cloudy", "autumn", 31, 0, 30) == "leaves"
    assert weather_for("cloudy", "autumn", 10, 40, 30) == "none"  # 40 * 0.7 = 28
    assert weather_for("cloudy", "spring", 50, 0, 30) == "none"


from zoneinfo import ZoneInfo

from custom_components.seasonal_effects.logic import next_theme

AMS = ZoneInfo("Europe/Amsterdam")


def _at(y, m, d, h=10):
    return datetime(y, m, d, h, tzinfo=AMS)


def test_next_theme_christmas_already_running():
    """On 20 December Christmas is on since the 6th (after Sinterklaas) and is the next holiday."""
    theme, starts, day = next_theme(_at(2026, 12, 20), COUNTRY_NL)
    assert theme == "christmas"
    assert day == date(2026, 12, 25)
    assert starts == datetime(2026, 12, 6, 0, tzinfo=AMS)


def test_next_theme_new_year_starts_in_the_evening():
    theme, starts, day = next_theme(_at(2026, 12, 27), COUNTRY_NL)
    assert theme == "new_year"
    assert day == date(2026, 12, 31)
    assert starts == datetime(2026, 12, 31, 18, tzinfo=AMS)


def test_next_theme_after_new_year_and_carnival():
    theme, _, day = next_theme(_at(2027, 1, 1, 12), COUNTRY_NL)
    assert (theme, day) == ("carnival", date(2027, 2, 7))  # Easter 2027 is 28 March
    theme, _, day = next_theme(_at(2027, 2, 10), COUNTRY_NL)
    assert (theme, day) == ("valentine", date(2027, 2, 14))


def test_next_theme_generic_and_enabled():
    theme, starts, day = next_theme(_at(2026, 11, 20), COUNTRY_GENERIC)
    assert theme == "christmas" and starts == datetime(2026, 12, 1, 0, tzinfo=AMS)
    theme, _, day = next_theme(_at(2026, 11, 20), COUNTRY_NL, enabled=["halloween"])
    assert (theme, day) == ("halloween", date(2027, 10, 31))
    assert next_theme(_at(2026, 11, 20), COUNTRY_NL, enabled=[]) is None
