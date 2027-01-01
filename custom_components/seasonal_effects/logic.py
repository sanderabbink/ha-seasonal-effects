"""Pure calculations: which theme, which season, snow and weather effects.

Nothing in here touches Home Assistant, so it can be tested on its own.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
import re
from typing import Any

from .const import (
    ALL_THEMES,
    CONF_PER_HOUR,
    COUNTRY_BE,
    COUNTRY_DE,
    COUNTRY_GENERIC,
    COUNTRY_NL,
    COUNTRY_THEMES,
    DEFAULT_SCHEDULE,
    RAIN_CONDITIONS,
    SNOWY_CONDITIONS,
    THEME_BIRTHDAY,
    THEME_CARNIVAL,
    THEME_CHRISTMAS,
    THEME_EASTER,
    THEME_FATHERS_DAY,
    THEME_FLEMISH_DAY,
    THEME_HALLOWEEN,
    THEME_KINGS_DAY,
    THEME_LIBERATION_DAY,
    THEME_MOTHERS_DAY,
    THEME_NEW_YEAR,
    THEME_NONE,
    THEME_SINTERKLAAS,
    THEME_ST_MARTIN,
    THEME_VALENTINE,
    THUNDER_CONDITIONS,
    WEATHER_LEAVES,
    WEATHER_NONE,
    WEATHER_RAIN,
    WEATHER_THUNDER,
)


def easter_sunday(year: int) -> date:
    """Gregorian Easter Sunday (anonymous Gregorian algorithm)."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7  # noqa: E741
    m = (a + 11 * h + 22 * l) // 451
    month, day = divmod(h + l - 7 * m + 114, 31)
    return date(year, month, day + 1)


def nth_weekday(year: int, month: int, weekday: int, n: int) -> date:
    """The n-th given weekday (Monday = 0) of a month."""
    first = date(year, month, 1)
    offset = (weekday - first.weekday()) % 7
    return first + timedelta(days=offset + 7 * (n - 1))


def kings_day(year: int) -> date:
    """Koningsdag: 27 April, or 26 April when the 27th is a Sunday."""
    day = date(year, 4, 27)
    return day - timedelta(days=1) if day.weekday() == 6 else day


def season(today: date, southern: bool = False) -> str:
    """Astronomical season (approximate dates), mirrored for the southern hemisphere."""
    md = today.month * 100 + today.day
    if 321 <= md < 621:
        name = "spring"
    elif 621 <= md < 923:
        name = "summer"
    elif 923 <= md < 1221:
        name = "autumn"
    else:
        name = "winter"
    if southern:
        name = {"spring": "autumn", "summer": "winter", "autumn": "spring", "winter": "summer"}[name]
    return name


@dataclass(frozen=True)
class Holiday:
    """A holiday theme: on from start until end (local time, end not included)."""

    theme: str
    start: datetime
    end: datetime
    day: date  # the holiday itself, for countdowns


def _whole(theme: str, first: date, last: date | None = None, day: date | None = None) -> Holiday:
    """A theme for whole days, first to last."""
    last = last or first
    return Holiday(theme, datetime.combine(first, time()), datetime.combine(last + timedelta(days=1), time()), day or first)


def _hours(theme: str, day: date, start: int, end: int) -> Holiday:
    """A theme for some hours of one day; end may run past midnight (25 = 01:00 the next day)."""
    midnight = datetime.combine(day, time())
    return Holiday(theme, midnight + timedelta(hours=start), midnight + timedelta(hours=end), day)


def holidays(year: int, country: str) -> list[Holiday]:
    """The holiday themes of one year in a country's calendar.

    Mother's Day, Father's Day, St. Nicholas and carnival fall on other days per country.
    """
    easter = easter_sunday(year)
    common = [
        _hours(THEME_NEW_YEAR, date(year, 12, 31), 18, 25),
        _whole(THEME_EASTER, easter, easter + timedelta(days=1)),
        _whole(THEME_VALENTINE, date(year, 2, 14)),
        _whole(THEME_HALLOWEEN, date(year, 10, 31)),
    ]
    christmas = date(year, 12, 25)
    if country == COUNTRY_GENERIC:
        return [*common, _whole(THEME_CHRISTMAS, date(year, 12, 1), date(year, 12, 26), christmas)]
    if country == COUNTRY_DE:
        return [
            *common,
            # Nikolaustag; Advent and Christmas from 1 December.
            _whole(THEME_SINTERKLAAS, date(year, 12, 6)),
            _whole(THEME_CHRISTMAS, date(year, 12, 1), date(year, 12, 26), christmas),
            # Weiberfastnacht to Fastnachtsdienstag; the day itself is Rosenmontag.
            _whole(THEME_CARNIVAL, easter - timedelta(days=52), easter - timedelta(days=47),
                   easter - timedelta(days=48)),
            _whole(THEME_MOTHERS_DAY, nth_weekday(year, 5, 6, 2)),
            # Vatertag is Ascension Day.
            _whole(THEME_FATHERS_DAY, easter + timedelta(days=39)),
            _hours(THEME_ST_MARTIN, date(year, 11, 11), 16, 21),
        ]
    if country == COUNTRY_BE:
        return [
            *common,
            # Sinterklaas brings the presents on the morning of 6 December; Christmas after that.
            _whole(THEME_SINTERKLAAS, date(year, 11, 15), date(year, 12, 6), date(year, 12, 6)),
            _whole(THEME_CHRISTMAS, date(year, 12, 7), date(year, 12, 26), christmas),
            _whole(THEME_CARNIVAL, easter - timedelta(days=49), easter - timedelta(days=47)),
            _whole(THEME_MOTHERS_DAY, nth_weekday(year, 5, 6, 2)),
            # Vaderdag in Belgium is the second Sunday of June.
            _whole(THEME_FATHERS_DAY, nth_weekday(year, 6, 6, 2)),
            # Feest van de Vlaamse Gemeenschap (the Battle of the Golden Spurs, 1302).
            _whole(THEME_FLEMISH_DAY, date(year, 7, 11)),
            _hours(THEME_ST_MARTIN, date(year, 11, 11), 16, 21),
        ]
    # The Netherlands (also the fallback for an unknown country).
    return [
        *common,
        _whole(THEME_SINTERKLAAS, date(year, 11, 15), date(year, 12, 5), date(year, 12, 5)),
        # Christmas starts once Sinterklaas has gone.
        _whole(THEME_CHRISTMAS, date(year, 12, 6), date(year, 12, 26), christmas),
        _whole(THEME_KINGS_DAY, kings_day(year)),
        _whole(THEME_CARNIVAL, easter - timedelta(days=49), easter - timedelta(days=47)),
        _whole(THEME_LIBERATION_DAY, date(year, 5, 5)),
        _whole(THEME_MOTHERS_DAY, nth_weekday(year, 5, 6, 2)),
        _whole(THEME_FATHERS_DAY, nth_weekday(year, 6, 6, 3)),
        _hours(THEME_ST_MARTIN, date(year, 11, 11), 16, 21),
    ]


def _allowed(country: str, enabled: Iterable[str] | None) -> set[str]:
    allowed = set(COUNTRY_THEMES.get(country, COUNTRY_THEMES[COUNTRY_NL]))
    if enabled is not None:
        allowed &= set(enabled)
    return allowed


def theme_for(
    now: datetime,
    country: str,
    enabled: Iterable[str] | None = None,
    birthday: bool = False,
) -> str:
    """Pick the theme for this moment. When two apply, the first in ALL_THEMES wins."""
    allowed = _allowed(country, enabled)
    local = now.replace(tzinfo=None)
    # Last year too: New Year's Eve runs into the first hour of January.
    active = {
        h.theme
        for year in (now.year - 1, now.year)
        for h in holidays(year, country)
        if h.start <= local < h.end
    }
    if birthday:
        active.add(THEME_BIRTHDAY)
    for theme in ALL_THEMES:
        if theme in active and theme in allowed:
            return theme
    return THEME_NONE


def snow_for(
    previous: bool,
    current_season: str,
    condition: str | None,
    temperature: float | None,
    on_below: float,
    off_above: float,
) -> bool:
    """Snow in autumn and winter when it snows or is cold; between the two limits it keeps its state.

    No snow when it rains or thunders, however cold it is. Sleet (snowy-rainy) counts as snow.
    """
    if current_season not in ("autumn", "winter"):
        return False
    if condition in SNOWY_CONDITIONS:
        return True
    if condition in RAIN_CONDITIONS or condition in THUNDER_CONDITIONS:
        return False
    if temperature is not None and temperature < on_below:
        return True
    if temperature is not None and temperature > off_above:
        return False
    return previous


def weather_for(
    condition: str | None,
    current_season: str,
    wind_speed: float | None,
    wind_gust: float | None,
    leaves_wind: float,
    rain: bool = True,
    leaves: bool = True,
) -> str:
    """Rain or thunder from the weather condition; falling leaves in a windy autumn."""
    if rain and condition in THUNDER_CONDITIONS:
        return WEATHER_THUNDER
    if rain and condition in RAIN_CONDITIONS:
        return WEATHER_RAIN
    if leaves and current_season == "autumn":
        # Gusts count for 70 %, so one gust does not start a storm of leaves.
        wind = max(wind_speed or 0.0, (wind_gust or 0.0) * 0.7)
        if wind >= leaves_wind:
            return WEATHER_LEAVES
    return WEATHER_NONE


def next_theme(
    now: datetime, country: str, enabled: Iterable[str] | None = None
) -> tuple[str, datetime, date] | None:
    """The next holiday (today counts until the day is over): its theme, when it starts, the day.

    Birthdays are left out.
    """
    allowed = _allowed(country, enabled)
    today = now.date()
    coming = [
        h
        for year in (now.year, now.year + 1)
        for h in holidays(year, country)
        if h.theme in allowed and h.day >= today
    ]
    if not coming:
        return None
    first = min(coming, key=lambda h: (h.day, ALL_THEMES.index(h.theme)))
    return first.theme, first.start.replace(tzinfo=now.tzinfo), first.day


# Words around a name in a birthday event: Dutch, English, German and French.
_BIRTHDAY_WORDS = re.compile(
    r"\b(?:gefeliciteerd(\s+met\s+(je|jouw|de|zijn|haar)\s+verjaardag)?"
    r"|happy\s+birthday|alles\s+gute(\s+zum\s+geburtstag)?|joyeux\s+anniversaire"
    r"|verjaardag(\s+van)?|jarig|wordt|wird|turns|birthday(\s+of)?|b-?day|geburtstag(\s+von)?|anniversaire(\s+de)?)\b",
    re.IGNORECASE,
)
_BIRTH_YEAR = re.compile(r"\(?\*?\s*\b((?:19|20)\d{2})\b\s*\)?")
_AGE = re.compile(r"\(\s*(\d{1,3})\s*\)|\b(\d{1,3})\s*(?:jaar|jahre|years?)\b|\s(\d{1,3})\s*$", re.IGNORECASE)


def birthday_person(title: str | None, year: int) -> tuple[str | None, int | None]:
    """The name and the age in a birthday event title, as far as they are there.

    "Verjaardag van Jan", "Jan's birthday", "Jan (1986)", "Jan 40" and "🎂 Pien" all work.
    A title with only a greeting ("Gefeliciteerd met je verjaardag!") has no name.
    """
    text = str(title or "")
    age = None
    if found := _BIRTH_YEAR.search(text):
        born = int(found.group(1))
        if 0 < year - born < 130:
            age = year - born
        text = text[: found.start()] + " " + text[found.end() :]
    elif found := _AGE.search(text):
        number = int(next(g for g in found.groups() if g))
        if 0 < number < 130:
            age = number
        text = text[: found.start()] + " " + text[found.end() :]
    text = _BIRTHDAY_WORDS.sub(" ", text)
    text = re.sub(r"['’]s\b", " ", text)
    # Emoji and other symbols go; letters (also é, ü, ...), spaces, hyphens and '&' stay.
    text = re.sub(r"[^\w\s&'’.-]", " ", text)
    name = re.sub(r"\s+", " ", text).strip(" -–:,.!'’&")
    if not name or name.isdigit():
        return None, age
    return name, age


def full_schedule(chosen: dict[str, Any] | None) -> dict[str, dict[str, Any]]:
    """When each passer-by comes by: the chosen values, with the defaults for the rest."""
    result = {}
    for key, defaults in DEFAULT_SCHEDULE.items():
        values = {**defaults, **((chosen or {}).get(key) or {})}
        # The time field of the options screen gives seconds too.
        result[key] = {
            name: int(values[name]) if name == CONF_PER_HOUR else str(values[name])[:5]
            for name in defaults
        }
    return result
