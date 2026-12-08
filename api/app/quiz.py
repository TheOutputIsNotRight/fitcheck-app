"""Human wording for the career-map quiz (D7) and for O*NET rating names.

The model chooses WHICH 12 ratings to ask about (CareerMap.quiz_items); this
file only says how to ask. Items without a hand-written question fall back
to a template, so retraining can never break the quiz.
"""
from __future__ import annotations

QUESTIONS = {
    "K: Medicine and Dentistry": "How much do you know about diagnosing and treating illness and injury?",
    "S: Troubleshooting": "How good are you at finding the cause of a failing machine, system or program and fixing it?",
    "K: Food Production": "How much do you know about growing, harvesting or preparing food at scale?",
    "S: Science": "How often do you use scientific methods, like experiments and measurements, to solve problems?",
    "S: Writing": "How strong is your writing for reports, documentation or articles?",
    "S: Social Perceptiveness": "How well do you read people's reactions and understand why they react that way?",
    "K: Engineering and Technology": "How much do you know about designing and building equipment, structures or technology?",
    "K: History and Archeology": "How much do you know about history, past cultures and historical sources?",
    "S: Programming": "How comfortable are you writing computer programs?",
    "K: Fine Arts": "How much do you know about music, visual art, design, dance or theatre?",
    "S: Mathematics": "How comfortable are you using maths (statistics, algebra, calculus) to solve problems?",
    "K: Building and Construction": "How much do you know about building houses, roads or other structures?",
    "S: Installation": "How good are you at installing equipment, wiring or software to specification?",
    "K: Psychology": "How much do you know about human behaviour, motivation and mental health?",
    "S: Service Orientation": "How much do you enjoy actively looking for ways to help people?",
    "K: Biology": "How much do you know about living things, cells and organisms?",
    "S: Reading Comprehension": "How easily do you understand dense written material such as manuals or regulations?",
    "K: Therapy and Counseling": "How much do you know about counselling or rehabilitating people?",
    "S: Repairing": "How good are you at repairing machines or systems?",
    "S: Equipment Maintenance": "How often do you do routine maintenance on equipment?",
}

SCALE = ["None", "Basic", "Working", "Strong", "Expert"]   # answers 1..5


def readable(feature: str) -> str:
    """'S: Programming' -> 'Programming'."""
    return feature.split(": ", 1)[-1]


def kind(feature: str) -> str:
    return "skill" if feature.startswith("S:") else "knowledge"


def question(feature: str) -> str:
    if feature in QUESTIONS:
        return QUESTIONS[feature]
    name = readable(feature)
    return (f"How strong are you at {name.lower()}?" if kind(feature) == "skill"
            else f"How much do you know about {name.lower()}?")
