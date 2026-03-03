def calculate_points(prediction, result):
    points = 0

    # Qualy
    if prediction.qualy_p1 == result.qualy_p1:
        points += 5

    # Sprint
    if prediction.sprint_p1 == result.sprint_p1:
        points += 5
    if prediction.sprint_p2 == result.sprint_p2:
        points += 3
    if prediction.sprint_p3 == result.sprint_p3:
        points += 1

    # Race
    if prediction.race_p1 == result.race_p1:
        points += 10
    if prediction.race_p2 == result.race_p2:
        points += 6
    if prediction.race_p3 == result.race_p3:
        points += 4
    if prediction.fastest_lap == result.fastest_lap:
        points += 3

    # Bonus
    if prediction and result.safety_car:
        if result.safety_car:
            points += 2

    if prediction.driver_of_day == result.driver_of_day:
        points += 2

    if result.had_dnf:
        points += 2

    return points