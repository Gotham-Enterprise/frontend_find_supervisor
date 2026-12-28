import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it } from 'vitest'

import {
  type MedicalDirectorFormValues,
  medicalDirectorSchemaObject,
  offeringCredentialsSchema,
  supervisorSchemaObject,
} from '@/components/Signup/schema'
import { MedicalDirectorStepLicenseCredentials } from '@/components/Signup/SupervisorSignupForm/MedicalDirectorStepLicenseCredentials'
import { OfferingCredentialsFields } from '@/components/Signup/SupervisorSignupForm/OfferingCredentialsFields'
import { SupervisorStepLicenseCredentials } from '@/components/Signup/SupervisorSignupForm/SupervisorStepLicenseCredentials'
import { Form } from '@/components/ui/form'
import { DOCUMENT_TYPE_ERROR_MESSAGE } from '@/lib/utils/document-upload'

const TYPE_ERROR = DOCUMENT_TYPE_ERROR_MESSAGE
const pdf = () => new File(['x'], 'license.pdf', { type: 'application/pdf' })
const webp = () => new File(['x'], 'photo.webp', { type: 'image/webp' })

/** Like the signup wizard: steps unmount, form values stay. */
function Wizard({ children }: { children: ReactNode }) {
  const form = useForm<MedicalDirectorFormValues>({ mode: 'onTouched', shouldUnregister: false })
  const [onStep, setOnStep] = useState(true)
  return (
    <Form {...form}>
      <button type="button" onClick={() => setOnStep((v) => !v)}>
        change step
      </button>
      {onStep ? children : null}
    </Form>
  )
}

const shared = { stateOptions: [], supervisorTypesLoading: false, isSubmitting: false }
const STEPS = {
  supervisor: (
    <SupervisorStepLicenseCredentials
      {...shared}
      supervisorTypeOptions={[]}
      supervisorTypesData={[]}
      certificateOptions={[]}
      certificatesLoading={false}
    />
  ),
  'medical director': (
    <MedicalDirectorStepLicenseCredentials {...shared} supervisorTypesData={[]} />
  ),
  offering: (
    <OfferingCredentialsFields
      {...shared}
      offeringKey="supervising"
      title="Supervising Physician"
      typeData={undefined}
    />
  ),
}

const pick = (file: File) =>
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } })
const changeStep = () => fireEvent.click(screen.getByText('change step'))

describe.each(Object.entries(STEPS))('%s document upload', (_name, step) => {
  afterEach(cleanup)

  it('can replace a file after leaving and returning to the step', async () => {
    render(<Wizard>{step}</Wizard>)
    pick(pdf())
    await screen.findByText('license.pdf')
    changeStep()
    changeStep()

    fireEvent.click(screen.getByLabelText(/^Remove .* document$/))
    await waitFor(() => expect(screen.queryByText('license.pdf')).toBeNull())
    expect(screen.queryByText('Browse')).not.toBeNull()

    pick(new File(['x'], 'new.png', { type: 'image/png' }))
    await screen.findByText('new.png')
  })

  it('rejects a wrong file type right away and clears the error once replaced', async () => {
    render(<Wizard>{step}</Wizard>)
    pick(webp())
    await screen.findByText(TYPE_ERROR)

    fireEvent.click(screen.getByLabelText(/^Remove .* document$/))
    await waitFor(() => expect(screen.queryByText('photo.webp')).toBeNull())
    pick(pdf())
    await screen.findByText('license.pdf')
    await waitFor(() => expect(screen.queryByText(TYPE_ERROR)).toBeNull())
  })
})

describe('document schemas', () => {
  const schemas = {
    supervisor: supervisorSchemaObject.shape.licenseDoc,
    medicalDirector: medicalDirectorSchemaObject.shape.licenseDoc,
    offering: offeringCredentialsSchema.shape.verificationDoc,
  }

  it.each(Object.entries(schemas))('%s accepts only PDF, JPG, and PNG', (_name, schema) => {
    for (const type of ['application/pdf', 'image/jpeg', 'image/png']) {
      expect(schema.safeParse(new File(['x'], 'f', { type })).success).toBe(true)
    }
    for (const type of ['image/webp', 'image/heic', 'application/msword', '']) {
      expect(schema.safeParse(new File(['x'], 'f', { type })).error?.issues[0]?.message).toBe(
        TYPE_ERROR,
      )
    }
  })

  it('treats a cleared file as missing, not as a wrong type', () => {
    expect(schemas.supervisor.safeParse(null).error?.issues[0]?.message).toBe(
      'Please upload your license or verification doc',
    )
    expect(schemas.medicalDirector.safeParse(null).success).toBe(true)
    expect(schemas.offering.safeParse(null).success).toBe(true)
  })
})
