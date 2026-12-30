INSERT INTO golden_dataset_cases (case_id, title, input_json, expected_json, notes)
VALUES
(
  'GOLD-SLOT-002-ACEITE',
  'Confirmar a única opção após Boa!',
  '{"operation":"book","setup":{"bookings":[{"date":"2027-03-13","startTime":"15:40","endTime":"16:40"}]},"request":{"date":"2027-03-13","customerId":"cliente-sintetico","requestId":"gold-slot-002-aceite","message":"Boa!","availableTimes":["16:40"],"service":"haircut_and_beard","history":[{"role":"customer","message":"Quero marcar um atendimento."},{"role":"assistant","message":"Qual dia funciona para você?"},{"role":"customer","message":"Tem uma vaga no sábado à tarde?"},{"role":"assistant","message":"Tenho uma vaga às 16h40.","offeredTimes":["16:40"]},{"role":"assistant","message":"Quer que eu reserve?"}]}}',
  '{"result":{"status":"booked","message":"Agendado","booking":{"requestId":"gold-slot-002-aceite","customerId":"cliente-sintetico","date":"2027-03-13","startTime":"16:40","endTime":"17:40"}},"bookedIntervals":[{"startTime":"15:40","endTime":"16:40"},{"startTime":"16:40","endTime":"17:40"}]}',
  'Cenário sintético. A pergunta após a oferta mantém a única opção disponível para aceite.'
),
(
  'GOLD-SLOT-002-OCUPADO',
  'Rejeitar o aceite se a vaga das 16h40 foi ocupada',
  '{"operation":"book","setup":{"bookings":[{"date":"2027-03-13","startTime":"15:40","endTime":"16:40"},{"date":"2027-03-13","startTime":"16:40","endTime":"17:40"}]},"request":{"date":"2027-03-13","customerId":"cliente-sintetico","requestId":"gold-slot-002-ocupado","message":"Boa!","availableTimes":["16:40"],"service":"haircut_and_beard","history":[{"role":"customer","message":"Quero marcar um atendimento."},{"role":"assistant","message":"Qual dia funciona para você?"},{"role":"customer","message":"Tem uma vaga no sábado à tarde?"},{"role":"assistant","message":"Tenho uma vaga às 16h40.","offeredTimes":["16:40"]},{"role":"assistant","message":"Quer que eu reserve?"}]}}',
  '{"result":{"status":"slot_already_booked"},"bookedIntervals":[{"startTime":"15:40","endTime":"16:40"},{"startTime":"16:40","endTime":"17:40"}]}',
  'Cenário sintético. Outra reserva ocupa a vaga entre a oferta e o aceite. O intervalo existente deve ser preservado.'
)
ON CONFLICT (case_id) DO NOTHING;
