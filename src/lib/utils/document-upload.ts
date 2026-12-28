/** Same types the upload fields advertise; anything else is rejected by the backend. */
const ACCEPTED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']

/** `accept` for document inputs. Only a hint: the OS picker and mobile browsers can bypass it. */
export const DOCUMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg'

export const DOCUMENT_TYPE_ERROR_MESSAGE =
  'Invalid file type. Please upload a PDF, JPG, or PNG file.'

/** True when no file is selected — required-ness is a separate rule. */
export function hasAcceptedDocumentType(value: unknown): boolean {
  return !(value instanceof File) || ACCEPTED_DOCUMENT_TYPES.includes(value.type.toLowerCase())
}
