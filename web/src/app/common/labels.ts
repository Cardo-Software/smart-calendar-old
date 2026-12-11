import type { ApiError } from './api-error';

/**
 * Textos de la interfaz que dependen de un valor del dominio (estado, rol,
 * tipo de recurso, día de la semana) y mensajes de error por código. La UI
 * nunca muestra el `message` crudo del backend: siempre pasa por aquí.
 */

export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  COMPLETED: 'Completada',
  NO_SHOW: 'No asistió',
};

export const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Dueño',
  STAFF: 'Equipo',
  CLIENT: 'Cliente',
};

export const KIND_LABELS: Record<string, string> = {
  STAFF: 'Profesional',
  TABLE: 'Mesa',
  ROOM: 'Sala',
};

/** Índice 0 = domingo, como `Date.getDay()`. */
export const WEEKDAY_LABELS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
export const WEEKDAY_SHORT_LABELS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
/** Mes abreviado por número (1-12), para la hoja de calendario de una cita. */
export const MONTH_SHORT_LABELS = [
  '',
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const UNEXPECTED = 'Ocurrió un error inesperado. Inténtalo de nuevo.';
const NO_PERMISSION = 'No tienes permiso para realizar esta acción.';

export const ERROR_MESSAGES: Record<string, string> = {
  NETWORK_ERROR: 'No se pudo conectar con el servidor. Verifica tu conexión.',
  UNKNOWN_ERROR: UNEXPECTED,
  INTERNAL_ERROR: UNEXPECTED,
  DATABASE_ERROR: UNEXPECTED,
  UNHANDLED_HTTP_ERROR: UNEXPECTED,
  ROUTE_NOT_FOUND: 'La ruta solicitada no existe.',
  INVALID_REQUEST: 'La petición no es válida.',
  VALIDATION_FAILED: 'Revisa los datos marcados.',
  TOO_MANY_REQUESTS: 'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
  RESOURCE_ALREADY_EXISTS: 'Ya existe un registro con esos datos.',
  RESOURCE_NOT_FOUND: 'El recurso no existe.',
  RELATED_RESOURCE_INVALID: 'El registro referenciado no existe o está en uso.',
  VALUE_TOO_LONG: 'Uno de los valores es demasiado largo.',
  UNAUTHENTICATED: 'Necesitas iniciar sesión para continuar.',
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos.',
  INVALID_TOKEN: 'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
  INVALID_ACTION_TOKEN: 'Este enlace ya no es válido.',
  EMAIL_NOT_VERIFIED: 'Confirma tu correo para entrar: pide un código y escríbelo.',
  OTP_INVALID: 'El código no es correcto. Revísalo o pide uno nuevo.',
  OTP_EXPIRED: 'El código caducó. Pide uno nuevo.',
  OTP_TOO_MANY_ATTEMPTS: 'Demasiados intentos con este código. Pide uno nuevo.',
  ACCOUNT_DELETION_INVALID:
    'Este enlace ya no es válido. Si aún quieres eliminar la cuenta, pídelo de nuevo desde la app.',
  EMAIL_CHANGE_INVALID:
    'Este enlace ya no es válido. Si aún quieres cambiar tu correo, pídelo de nuevo desde Mi negocio.',
  ACCOUNT_EMAIL_UNCHANGED: 'Ya inicias sesión con ese correo.',
  INSUFFICIENT_ROLE: NO_PERMISSION,
  FORBIDDEN: NO_PERMISSION,
  ACCOUNT_EMAIL_TAKEN: 'Ya existe una cuenta con ese correo. Inicia sesión.',
  CLIENT_ALREADY_REGISTERED: 'Ya existe una cuenta con ese teléfono. Inicia sesión.',
  CLIENT_HAS_NO_ACCESS: 'Esta cuenta no tiene acceso.',
  BUSINESS_NOT_FOUND: 'El negocio no existe.',
  BUSINESS_SLUG_TAKEN: 'Esa dirección ya está en uso. Elige otra.',
  BUSINESS_SLUG_INVALID: 'La dirección sólo admite minúsculas, números y guiones.',
  BUSINESS_TIMEZONE_INVALID: 'La zona horaria no es válida.',
  RESOURCE_UNAVAILABLE: 'El recurso no está disponible.',
  RESOURCE_CAPACITY_REQUIRED: 'Indica la capacidad (personas) de la mesa o sala.',
  RESOURCE_DOES_NOT_OFFER_SERVICE: 'Ese servicio no está disponible con este recurso.',
  SCHEDULE_ENTRY_INVERTED: 'La hora de fin debe ser posterior a la de inicio.',
  SCHEDULE_ENTRIES_OVERLAP: 'Hay tramos de horario que se solapan en el mismo día.',
  PHOTO_INVALID: 'La foto no es válida. Usa una imagen JPG, PNG o WebP de menos de 2 MB.',
  OPENING_HOURS_NEED_TABLES: 'Crea al menos una mesa: el horario se aplica a las mesas.',
  TABLE_ZONE_NOT_FOUND: 'La zona ya no existe.',
  TABLE_ZONE_NAME_TAKEN: 'Ya existe una zona con ese nombre.',
  FLOOR_PLAN_OUT_OF_BOUNDS: 'Algo se sale del plano. Acércalo o agranda el plano.',
  FLOOR_PLAN_TABLES_OVERLAP: 'Hay dos mesas encimadas. Sepáralas para guardar.',
  FLOOR_PLAN_TABLE_NOT_IN_PLAN:
    'Una mesa cambió de zona mientras editabas. Recarga el plano y vuelve a acomodarla.',
  FLOOR_PLAN_LABEL_REQUIRED: 'Un texto del plano está vacío. Escríbelo o bórralo.',
  FLOOR_PLAN_ELEMENT_SIZE: 'Algo del plano no tiene tamaño. Dale largo y fondo, o bórralo.',
  FLOOR_PLAN_ASSISTANT_UNAVAILABLE:
    'El asistente del plano no está disponible por ahora. Puedes acomodar el plano a mano.',
  FLOOR_PLAN_ASSISTANT_FAILED: 'El asistente no pudo responder. Intenta de nuevo.',
  BOOKING_ASSISTANT_UNAVAILABLE:
    'El asistente no está disponible por ahora. Puedes reservar con el formulario.',
  BOOKING_ASSISTANT_FAILED:
    'El asistente no pudo responder. Intenta de nuevo; esta pregunta no se cuenta.',
  BOOKING_ASSISTANT_LIMIT_REACHED:
    'Ya usaste tus preguntas de este mes. Puedes reservar con el formulario o llamar al negocio.',
  SERVICE_NOT_FOUND: 'El servicio no existe.',
  SERVICE_NAME_TAKEN: 'Ya existe un servicio con ese nombre.',
  CLIENT_NOT_FOUND: 'El cliente no existe.',
  CLIENT_PHONE_TAKEN: 'Ya existe un cliente con ese teléfono.',
  CLIENT_EMAIL_TAKEN: 'Ya existe un cliente con ese correo.',
  CLIENT_ID_REQUIRED: 'Indica para qué cliente es la reserva.',
  CANNOT_BOOK_FOR_OTHERS: 'No puedes reservar en nombre de otro cliente.',
  BOOKING_NOT_FOUND: 'La reserva no existe.',
  BOOKING_OVERLAP: 'Ese horario acaba de ocuparse. Elige otro.',
  BOOKING_INVALID_STATE: 'La reserva ya no admite ese cambio.',
  SLOT_NOT_AVAILABLE: 'Ese horario no está disponible. Elige otro.',
  BOOKING_LIMIT_REACHED:
    'Ya tienes 2 reservas activas. Cuando pase o canceles una podrás hacer otra.',
  CANCELLATION_LIMIT_REACHED:
    'Ya cancelaste una reserva esta semana. Si necesitas cambiarla, reagéndala o contacta al negocio.',
  DATE_IN_PAST: 'La fecha ya pasó.',
  PARTY_SIZE_REQUIRED: 'Indica para cuántas personas es la reserva.',
  PARTY_SIZE_EXCEEDS_CAPACITY: 'La mesa no tiene capacidad para tantas personas.',
  CLIENT_HAS_NO_EMAIL: 'Este cliente no tiene correo registrado. Agrégalo en su ficha.',
  CLIENT_EMAIL_NOT_VERIFIED:
    'Este cliente aún no confirma su correo. Cuando abra el enlace que le mandamos podrás pedirle confirmación.',
  MAIL_DELIVERY_FAILED: 'No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.',
};

/** Mensaje para el usuario según el código del error. */
export function errorMessage(error: ApiError): string {
  return ERROR_MESSAGES[error.code] ?? UNEXPECTED;
}
