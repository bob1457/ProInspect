from enum import Enum


class InspectionType(str, Enum):
    move_in = "move_in"
    move_out = "move_out"


class InspectionStatus(str, Enum):
    draft = "draft"
    scheduled = "scheduled"
    in_progress = "in_progress"
    completed = "completed"
    signed = "signed"
    archived = "archived"


class ConditionCode(str, Enum):
    """RTB-27 condition codes used in room inspection items."""
    V = "V"    # Good / Vacant
    D = "D"    # Damaged
    F = "F"    # Fair
    S = "S"    # Satisfactory
    P = "P"    # Poor
    B = "B"    # Below standard
    M = "M"    # Missing
    DT = "DT"  # Dirty
    ST = "ST"  # Stained
