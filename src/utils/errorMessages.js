const PERMISSION_DENIED_MESSAGE =
  'Brak uprawnień do modyfikacji danych — zaloguj się na konto prowadzącego.';

export function formatOperationError(error, context) {
  if (
    error?.code === '42501' ||
    /permission denied/i.test(error?.message || '')
  ) {
    return PERMISSION_DENIED_MESSAGE;
  }

  return `${context}: ${error?.message || 'Nieznany błąd.'}`;
}
