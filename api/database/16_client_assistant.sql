-- 16_client_assistant.sql — preguntas del cliente al asistente de reservas
-- (Claude) en la página del negocio. Forward-only.
-- Documentación: schema/16_client_assistant.md

-- Cada fila es una pregunta del cliente con su respuesta. Sirve de historial
-- (la conversación del mes sale de aquí, no del navegador) y de contador del
-- tope mensual: se cuentan las filas del cliente en el mes (`period`, en la
-- zona del negocio). Si el asistente falla, la fila se borra y no cuenta.
CREATE TABLE client_assistant_message (
  id           CHAR(36)      NOT NULL,
  business_id  CHAR(36)      NOT NULL,
  client_id    CHAR(36)      NOT NULL,
  period       CHAR(7)       NOT NULL,
  question     VARCHAR(500)  NOT NULL,
  reply        TEXT          NULL,
  proposal     JSON          NULL,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_client_assistant_message_client_period (client_id, period),
  KEY ix_client_assistant_message_business (business_id),
  CONSTRAINT fk_client_assistant_message_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT,
  CONSTRAINT fk_client_assistant_message_client FOREIGN KEY (client_id) REFERENCES client (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
