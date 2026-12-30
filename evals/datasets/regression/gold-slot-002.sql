INSERT INTO golden_dataset_cases (case_id, title, input_json, expected_json, notes)
VALUES (
  'GOLD-SLOT-002',
  'Oferecer apenas 16h40 no sábado',
  '{"setup":{"bookings":[{"date":"2027-03-13","startTime":"15:40","endTime":"16:40"}]},"request":{"date":"2027-03-13","message":"Tem uma vaga no sábado à tarde?","availableTimes":["15:50","16:40"],"service":"haircut_and_beard","history":[{"role":"customer","message":"Quero marcar um atendimento."},{"role":"assistant","message":"Qual dia funciona para você?"}]}}',
  '{"decision":{"action":"offer_slots","offeredTimes":["16:40"]}}',
  'Cenário sintético. A data já está resolvida. A opção das 15h50 se sobrepõe à reserva anterior.'
)
ON CONFLICT (case_id) DO NOTHING;
