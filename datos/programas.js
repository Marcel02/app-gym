// Programas de 6 semanas. Cada ejercicio: [id, series, repeticiones mínimas, máximas]
// vueltas: cuántas veces haces cada día por semana. menos: series que se quitan a cada ejercicio
const EMPUJE = ['Empuje', [['Barbell_Bench_Press_-_Medium_Grip', 4, 6, 10], ['Incline_Dumbbell_Press', 3, 8, 12], ['Seated_Dumbbell_Press', 3, 8, 12], ['Side_Lateral_Raise', 4, 12, 20], ['Cable_Rope_Overhead_Triceps_Extension', 3, 10, 15], ['Triceps_Pushdown', 3, 10, 15]]];
const TIRON = ['Tirón', [['Wide-Grip_Lat_Pulldown', 4, 8, 12], ['Seated_Cable_Rows', 4, 8, 12], ['One-Arm_Dumbbell_Row', 3, 8, 12], ['Reverse_Machine_Flyes', 3, 12, 20], ['Incline_Dumbbell_Curl', 3, 8, 12], ['Machine_Preacher_Curls', 3, 10, 15]]];
const PIERNA = ['Pierna', [['Barbell_Squat', 4, 6, 10], ['Romanian_Deadlift', 3, 8, 12], ['Leg_Press', 3, 10, 15], ['Seated_Leg_Curl', 3, 10, 15], ['Leg_Extensions', 3, 10, 15], ['Standing_Calf_Raises', 4, 10, 15], ['Cable_Crunch', 3, 10, 15]]];
export const SEMANAS = 6;
export const PROGRAMAS = [
  { id: 'entero3', nombre: 'Cuerpo entero', dias: 3, vueltas: 1, para: 'Si puedes ir pocos días. Cada músculo, varias veces por semana.', rutinas: [
    ['Cuerpo entero A', [['Barbell_Squat', 3, 6, 10], ['Barbell_Bench_Press_-_Medium_Grip', 3, 6, 10], ['Seated_Cable_Rows', 3, 8, 12], ['Seated_Leg_Curl', 3, 10, 15], ['Side_Lateral_Raise', 3, 12, 20], ['Cable_Rope_Overhead_Triceps_Extension', 2, 10, 15]]],
    ['Cuerpo entero B', [['Romanian_Deadlift', 3, 8, 12], ['Incline_Dumbbell_Press', 3, 8, 12], ['Wide-Grip_Lat_Pulldown', 3, 8, 12], ['Leg_Extensions', 3, 10, 15], ['Standing_Calf_Raises', 3, 10, 15], ['Incline_Dumbbell_Curl', 3, 8, 12]]],
    ['Cuerpo entero C', [['Leg_Press', 3, 10, 15], ['Seated_Dumbbell_Press', 3, 8, 12], ['One-Arm_Dumbbell_Row', 3, 8, 12], ['Barbell_Hip_Thrust', 3, 8, 12], ['Reverse_Machine_Flyes', 3, 12, 20], ['Cable_Crunch', 3, 10, 15]]]] },
  { id: 'torso4', nombre: 'Torso y pierna', dias: 4, vueltas: 1, para: 'El más equilibrado. Cada músculo, dos veces por semana.', rutinas: [
    ['Torso A', [['Barbell_Bench_Press_-_Medium_Grip', 4, 6, 10], ['Seated_Cable_Rows', 4, 8, 12], ['Seated_Dumbbell_Press', 3, 8, 12], ['Side_Lateral_Raise', 3, 12, 20], ['Incline_Dumbbell_Curl', 3, 8, 12], ['Cable_Rope_Overhead_Triceps_Extension', 3, 10, 15]]],
    ['Pierna A', [['Barbell_Squat', 4, 6, 10], ['Romanian_Deadlift', 3, 8, 12], ['Leg_Extensions', 3, 10, 15], ['Seated_Leg_Curl', 3, 10, 15], ['Standing_Calf_Raises', 4, 10, 15]]],
    ['Torso B', [['Wide-Grip_Lat_Pulldown', 4, 8, 12], ['Incline_Dumbbell_Press', 4, 8, 12], ['One-Arm_Dumbbell_Row', 3, 8, 12], ['Reverse_Machine_Flyes', 3, 12, 20], ['Machine_Preacher_Curls', 3, 10, 15], ['Triceps_Pushdown', 3, 10, 15]]],
    ['Pierna B', [['Leg_Press', 4, 8, 12], ['Barbell_Hip_Thrust', 3, 8, 12], ['Seated_Leg_Curl', 3, 10, 15], ['Leg_Extensions', 3, 10, 15], ['Standing_Calf_Raises', 4, 10, 15], ['Cable_Crunch', 3, 10, 15]]]] },
  { id: 'ppl3', nombre: 'Empuje, tirón y pierna', dias: 3, vueltas: 1, para: 'Un día por zona, con más series ese día.', rutinas: [EMPUJE, TIRON, PIERNA] },
  { id: 'ppl6', nombre: 'Empuje, tirón y pierna', dias: 6, vueltas: 2, menos: 1, para: 'Para ir casi todos los días. Los tres días se hacen dos veces.', rutinas: [EMPUJE, TIRON, PIERNA] },
];
