# Registro compartilhado de ofertas

O histórico recebido na requisição pode divergir da oferta que o assistente enviou. Para o piloto, cada instância da API consulta o registro compartilhado de ofertas do backend antes de autorizar uma reserva, preservando a execução stateless. A agenda verifica conflitos na gravação porque a disponibilidade pode mudar entre a oferta e o aceite.
