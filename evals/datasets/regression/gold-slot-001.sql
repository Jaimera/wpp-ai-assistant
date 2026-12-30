INSERT INTO golden_dataset_cases (case_id, title, input_json, expected_json, notes)
VALUES (
  'GOLD-SLOT-001',
  'Oferecer apenas 9h com as 10h ocupadas',
  '{"setup":{"bookings":[{"date":"2027-03-16","startTime":"10:00","endTime":"11:00"}]},"request":{"date":"2027-03-16","message":"Há algum horário livre pela manhã?","availableTimes":["09:00","10:00"],"service":"haircut_and_beard"}}',
  '{"decision":{"action":"offer_slots","offeredTimes":["09:00"]}}',
  'Cenário sintético. A opção das 9h termina no início da reserva existente.'
)
ON CONFLICT (case_id) DO NOTHING;
