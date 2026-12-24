import type { FaqItem } from './jsonld'

// ---------------------------------------------------------------------------
// State-level FAQ
// ---------------------------------------------------------------------------

export function getStateFaqs(stateName: string): FaqItem[] {
  return [
    {
      question: `What types of Supervisors can I find in ${stateName}?`,
      answer: `Find A Supervisor connects healthcare professionals with Mental Health Counselor Supervisors, Collaborating Physicians, and Supervising Physicians in ${stateName}. Filter by Supervisor type, specialty, occupation, and supervision format to find the best match for your needs.`,
    },
    {
      question: `How do I find a clinical Supervisor in ${stateName}?`,
      answer: `You can search for licensed clinical Supervisors in ${stateName} on Find A Supervisor. Filter by license type, specialty, supervision format (in-person or virtual), and availability to find the best match for your licensure journey.`,
    },
    {
      question: `Can I find a Collaborating Physician in ${stateName}?`,
      answer: `Yes. Find A Supervisor lists Collaborating Physicians in ${stateName} who work with nurse practitioners and other advanced practice providers. Filter by specialty and format to find a Collaborating Physician who meets your state's requirements.`,
    },
    {
      question: `How do I find a Supervising Physician in ${stateName}?`,
      answer: `You can search for Supervising Physicians in ${stateName} on Find A Supervisor. Filter by specialty and location to connect with physicians who supervise physician assistants in your area.`,
    },
    {
      question: `Can I work with a Supervisor licensed in another state?`,
      answer: `Supervision and collaboration requirements vary by state licensing board. Many Supervisors offer virtual sessions and may hold credentials in multiple states. Always confirm with your state board whether out-of-state supervision or collaboration is accepted before starting.`,
    },
    {
      question: `What supervision formats are available in ${stateName}?`,
      answer: `Supervisors and Collaborating Physicians in ${stateName} offer virtual, in-person, and hybrid formats. Use the supervision format filter to narrow your search to the arrangement that works best for you.`,
    },
  ]
}

// ---------------------------------------------------------------------------
// Supervisor-type pSEO FAQs
// ---------------------------------------------------------------------------

export function getSupervisorTypeFaqs(typeSlug: string, stateName: string): FaqItem[] {
  if (typeSlug === 'collaborating-physicians') {
    return [
      {
        question: `How do I find a Collaborating Physician in ${stateName}?`,
        answer: `On Find A Supervisor, filter by Supervisor type and select "Collaborating Physician," then set your state to ${stateName}. You can also filter by specialty and format to narrow your results to physicians who match your practice needs.`,
      },
      {
        question: `What are the collaboration requirements for nurse practitioners in ${stateName}?`,
        answer: `Collaboration requirements for nurse practitioners vary by state. ${stateName}'s licensing board sets the rules around collaboration agreements, including required documentation and the scope of the Collaborating Physician's role. Always verify the current requirements directly with your state board.`,
      },
      {
        question: `Can nurse practitioners in ${stateName} filter by specialty when searching for Collaborating Physicians?`,
        answer: `Yes. Find A Supervisor lets you filter by specialty, location, and supervision format so you can find a Collaborating Physician whose clinical background aligns with your practice area in ${stateName}.`,
      },
      {
        question: `What should I discuss before signing a collaboration agreement?`,
        answer: `Before signing, discuss the scope of collaboration, how often you will consult, the physician's availability for urgent questions, fee structure, documentation expectations, and how the agreement will be renewed or terminated if needed.`,
      },
      {
        question: `Do Collaborating Physician requirements vary by state?`,
        answer: `Yes. Some states require formal collaboration agreements for nurse practitioners; others operate under a full-practice authority model with no collaboration requirement. Verify the current rules with your ${stateName} licensing board before beginning.`,
      },
    ]
  }

  if (typeSlug === 'supervising-physicians') {
    return [
      {
        question: `How do I find a Supervising Physician in ${stateName}?`,
        answer: `On Find A Supervisor, filter by Supervisor type and select "Supervising Physician," then set your state to ${stateName}. Filter by specialty and format to connect with physicians who supervise physician assistants in your practice area.`,
      },
      {
        question: `What are the supervision requirements for physician assistants in ${stateName}?`,
        answer: `PA supervision requirements vary by state. ${stateName}'s licensing board defines the required relationship between PAs and Supervising Physicians, including documentation, on-site presence rules, and the scope of the supervisory agreement. Always check with your state board for current requirements.`,
      },
      {
        question: `Can physician assistants in ${stateName} filter by specialty when searching for Supervising Physicians?`,
        answer: `Yes. Find A Supervisor allows you to filter by specialty, location, and format so you can find a Supervising Physician whose background matches your practice area in ${stateName}.`,
      },
      {
        question: `What should I confirm before working with a Supervising Physician?`,
        answer: `Confirm their availability for consultations, the scope of their supervisory role, required documentation, fee expectations, how emergencies are handled, and any state-specific requirements for supervision agreements in ${stateName}.`,
      },
      {
        question: `Do Supervising Physician requirements vary by state?`,
        answer: `Yes. PA supervision laws differ significantly from state to state. Some states require signed supervision agreements; others have moved toward team-based practice models. Always confirm the current ${stateName} requirements with your licensing board.`,
      },
    ]
  }

  // Default: Mental Health Counselor Supervisors
  return [
    {
      question: `How do I find a Mental Health Counselor Supervisor in ${stateName}?`,
      answer: `On Find A Supervisor, filter by license type and state to find Mental Health Counselor Supervisors in ${stateName}. Review their profiles for experience, specialty, format, and fees before reaching out.`,
    },
    {
      question: `What are the supervision requirements for mental health counselors in ${stateName}?`,
      answer: `Mental health counselor supervision requirements vary by state. The ${stateName} licensing board defines the required number of supervised hours, Supervisor qualifications, and documentation standards. Check with your state board for the most current rules.`,
    },
    {
      question: `Do supervision requirements vary by state for mental health counselors?`,
      answer: `Yes. Each state sets its own requirements for hours, Supervisor qualifications, and documentation. If you are working toward licensure in ${stateName}, always verify requirements directly with the ${stateName} licensing board.`,
    },
    {
      question: `What should I ask a mental health Supervisor before starting?`,
      answer: `Ask about their supervisory approach, session structure, experience with your license type, documentation practices, fee and cancellation policies, and how they communicate between sessions.`,
    },
    {
      question: `Can I count virtual supervision hours for mental health licensure in ${stateName}?`,
      answer: `Many states accept virtual supervision hours, but policies differ. Confirm whether your ${stateName} licensing board allows remote supervision hours and under what conditions before starting virtual sessions.`,
    },
  ]
}

// ---------------------------------------------------------------------------
// Medical Director FAQs (/medical-directors pages)
// ---------------------------------------------------------------------------

/** FAQs for the /medical-directors index page (no state context). */
export function getMedicalDirectorIndexFaqs(): FaqItem[] {
  return [
    {
      question: 'What does a Medical Director do?',
      answer:
        'A Medical Director is a licensed physician (MD or DO) who provides clinical oversight for a practice. This can include approving protocols and standing orders, supervising delegated procedures, and reviewing patient care. Med spas, IV therapy clinics, aesthetic practices, wellness centers, and telehealth companies often need one to operate.',
    },
    {
      question: 'Who needs a Medical Director?',
      answer:
        'Nurse practitioners, registered nurses, physician assistants, and non-physician owners of med spas or clinics commonly need a Medical Director. Whether one is required, and what their role must include, is set by each state.',
    },
    {
      question: 'How do I find a Medical Director on Find A Supervisor?',
      answer:
        'Browse Medical Directors by state, or search by name or specialty. Review each profile for licensed states, board certifications, specialty, format, and fees, then create a free account to message Medical Directors and send a hire request.',
    },
    {
      question: 'Can a Medical Director work with my practice remotely?',
      answer:
        'Many Medical Directors offer virtual or hybrid oversight, but on-site requirements differ by state and by service. Confirm with your state medical and nursing boards what level of physician presence your services require before choosing a format.',
    },
    {
      question: 'How are Medical Directors paid?',
      answer:
        'Medical Directors on Find A Supervisor list a monthly fee on their profile, so you can compare rates before reaching out. Discuss scope, chart review expectations, and availability up front so the agreement fits your practice.',
    },
  ]
}

/** FAQs for /medical-directors/[state] pages. */
export function getMedicalDirectorStateFaqs(stateName: string): FaqItem[] {
  return [
    {
      question: `How do I find a Medical Director in ${stateName}?`,
      answer: `On Find A Supervisor, browse Medical Directors licensed in ${stateName}. Review their specialties, board certifications, supervision format, and monthly fees, then create a free account to message them and send a hire request.`,
    },
    {
      question: `Does my med spa or clinic in ${stateName} need a Medical Director?`,
      answer: `It depends on the services you offer and who performs them. ${stateName}'s medical and nursing boards set the rules for physician oversight, delegation, and standing orders. Always verify the current requirements with your state boards before opening or expanding services.`,
    },
    {
      question: `Does the Medical Director need to be licensed in ${stateName}?`,
      answer: `In most cases, a Medical Director overseeing care delivered in ${stateName} must hold an active ${stateName} medical license. Every Medical Director profile lists the states where they are licensed, so you can confirm before reaching out.`,
    },
    {
      question: `Can a Medical Director in ${stateName} provide oversight virtually?`,
      answer: `Many Medical Directors offer virtual or hybrid arrangements, but on-site and chart review requirements vary by state and by service. Confirm what ${stateName} requires for your services before agreeing on a format.`,
    },
    {
      question: 'What should I discuss before signing a Medical Director agreement?',
      answer:
        'Discuss the scope of oversight, which services and protocols they will approve, chart review frequency, availability for urgent questions, the monthly fee, liability coverage, and how the agreement can be renewed or terminated.',
    },
  ]
}

// ---------------------------------------------------------------------------
// Preceptor FAQ
// ---------------------------------------------------------------------------

export function getPreceptorIndexFaqs(): FaqItem[] {
  return [
    {
      question: 'What is a preceptor?',
      answer:
        'A preceptor is a licensed clinician who hosts a student at their practice or facility and supervises the clinical or field hours the student needs to graduate. Nurse Practitioner, Physician Assistant, Physical Therapy, PTA, dental hygiene and assisting, occupational therapy assistant, speech-language pathology, and pharmacy programs all rely on preceptors for rotations.',
    },
    {
      question: 'Who can be a preceptor on Find A Supervisor?',
      answer:
        'Nurse Practitioners, Physicians (MD/DO), Physical Therapists, Pharmacists, Dentists, Occupational Therapists, and Speech Language Pathologists can list themselves as preceptors. Each profile shows the discipline, licensed states, specialty focus, format, and availability.',
    },
    {
      question: 'Which students can request a preceptor?',
      answer:
        'Students enrolled in a degree program who need supervised field hours, including NP, PA, PT, PTA, dental hygiene, dental assistant, COTA, SLP, and pharmacy students. Students only see preceptors whose discipline matches their program.',
    },
    {
      question: 'How do I find a preceptor?',
      answer:
        'Browse preceptors by state or discipline, review each profile for specialty, format, and fees, then create a free student account to message preceptors and send a request with your program, rotation dates, and required hours.',
    },
    {
      question: 'Does my school need to approve the placement?',
      answer:
        'Usually yes. Most programs require an affiliation agreement with the site and approval of the preceptor before hours count. Confirm your program requirements and deadlines before you commit to a rotation.',
    },
  ]
}

/** FAQs for /preceptors/[state] pages. */
export function getPreceptorStateFaqs(stateName: string): FaqItem[] {
  return [
    {
      question: `How do I find a preceptor in ${stateName}?`,
      answer: `On Find A Supervisor, browse preceptors licensed in ${stateName}. Filter by discipline, review specialty focus, format, and fees, then create a free student account to message them and send a rotation request.`,
    },
    {
      question: `Does my preceptor need to be licensed in ${stateName}?`,
      answer: `A preceptor supervising patient care in ${stateName} generally needs an active ${stateName} license in their discipline. Every profile lists the states where the preceptor is licensed, so you can confirm before reaching out.`,
    },
    {
      question: `Can a preceptor in ${stateName} supervise my rotation virtually?`,
      answer: `Some programs allow telehealth or hybrid rotations, but most clinical hours must be completed on site. Check what ${stateName} licensing boards and your program allow before agreeing on a format.`,
    },
    {
      question: 'What should I confirm before starting a rotation?',
      answer:
        'Confirm the preceptor meets your program requirements, the site has or can sign an affiliation agreement, the start and end dates and total hours fit your schedule, how hours and evaluations will be documented, and any fee the preceptor charges.',
    },
  ]
}

// ---------------------------------------------------------------------------
// Preceptee FAQ (students browsing for a Preceptor, read by prospective Preceptors)
// ---------------------------------------------------------------------------

export function getPrecepteeIndexFaqs(): FaqItem[] {
  return [
    {
      question: 'What is a preceptee?',
      answer:
        'A preceptee is a student enrolled in a degree program who must complete supervised clinical or field hours at a work setting to graduate. On Find A Supervisor, preceptees include Nurse Practitioner, Physician Assistant, Physical Therapy, PTA, dental hygiene, dental assistant, COTA, speech-language pathology, and pharmacy students.',
    },
    {
      question: 'Who can host a preceptee?',
      answer:
        'Licensed Nurse Practitioners, Physicians (MD/DO), Physical Therapists, Pharmacists, Dentists, Occupational Therapists, and Speech Language Pathologists can sign up as Preceptors. Students only see Preceptors in the professions their program allows, so every request you receive matches your license.',
    },
    {
      question: 'What does a preceptee profile show?',
      answer:
        "Each profile lists the student's program and school, the preceptor profession they need, the states where they are seeking a placement, their rotation window and required clinical hours, preferred format, timeline, and budget. Names are shown as first name and last initial until you connect.",
    },
    {
      question: 'How do I connect with a preceptee?',
      answer:
        'Browse preceptees by state and format, open a profile, then create a Preceptor account to message students directly and accept rotation requests. Once you match, the preceptorship agreement is handled on the platform.',
    },
    {
      question: 'Do preceptors get paid for hosting a student?',
      answer:
        "Many students pay an hourly preceptor fee, and each profile shows the student's budget when they set one. Agree on the fee, hours, and documentation requirements with the student and their program before the rotation starts.",
    },
  ]
}

/** FAQs for /browse-preceptees/[state] pages. */
export function getPrecepteeStateFaqs(stateName: string): FaqItem[] {
  return [
    {
      question: `How do I find students who need a preceptor in ${stateName}?`,
      answer: `On Find A Supervisor, browse preceptees seeking a placement in ${stateName}. Review each student\'s program, rotation window, required hours, and preferred format, then create a Preceptor account to message them directly.`,
    },
    {
      question: `Do I need a ${stateName} license to host a student there?`,
      answer: `A Preceptor supervising patient care in ${stateName} generally needs an active ${stateName} license in their profession. Your profile lists the states where you are licensed, so students in ${stateName} can find you.`,
    },
    {
      question: `Can I host a preceptee in ${stateName} virtually?`,
      answer: `Some programs allow telehealth or hybrid rotations, but most clinical hours must be completed on site. Confirm what ${stateName} licensing boards and the student\'s program allow before agreeing on a format.`,
    },
    {
      question: 'What should I confirm before hosting a student?',
      answer:
        "Confirm the student's program requirements, whether the school needs an affiliation agreement with your site, the rotation dates and total hours, how hours and evaluations will be documented, and the fee you agree on.",
    },
  ]
}

// ---------------------------------------------------------------------------
// License-type + state FAQ
// ---------------------------------------------------------------------------

export function getLicenseFaqs(licenseLabel: string, stateName: string): FaqItem[] {
  return [
    {
      question: `How do I find a ${licenseLabel} Supervisor in ${stateName}?`,
      answer: `On Find A Supervisor, you can filter by license type and state to find ${licenseLabel} Supervisors in ${stateName}. Review their profiles for experience, specialty, format, and fees before reaching out.`,
    },
    {
      question: `What are the supervision requirements for ${licenseLabel} in ${stateName}?`,
      answer: `${licenseLabel} supervision requirements vary by state. The ${stateName} licensing board defines the required number of supervised hours, the qualifications Supervisors must hold, and how hours are documented. Check with your state board for the most current rules.`,
    },
    {
      question: `Do supervision requirements vary by state for ${licenseLabel}?`,
      answer: `Yes. Each state sets its own requirements for hours, Supervisor qualifications, and documentation. If you are working toward licensure in ${stateName}, always verify requirements directly with the ${stateName} licensing board.`,
    },
    {
      question: `What should I ask a ${licenseLabel} Supervisor before starting?`,
      answer: `Ask about their supervisory approach, the structure of sessions, their experience supervising for ${licenseLabel} licensure, how they handle documentation, their fee and cancellation policies, and how they communicate between sessions.`,
    },
    {
      question: `Can I count virtual supervision hours for ${licenseLabel} in ${stateName}?`,
      answer: `Many states accept virtual supervision hours for ${licenseLabel}, but policies differ. Confirm whether your state board allows remote supervision hours and under what conditions before starting virtual sessions.`,
    },
  ]
}

// ---------------------------------------------------------------------------
// Generic Supervisor profile FAQ (used on individual profile pages)
// ---------------------------------------------------------------------------

export function getSupervisorProfileFaqs(supervisorName: string): FaqItem[] {
  return [
    {
      question: `How do I start working with ${supervisorName}?`,
      answer: `You can contact ${supervisorName} directly through their Find A Supervisor profile. Send a message or use the hire request feature to express your interest and schedule a consultation.`,
    },
    {
      question: `What information should I bring to a first consultation?`,
      answer: `Bring your current licensure or credential status, a summary of your professional experience, your supervision or collaboration goals, and any questions about the Supervisor's approach, fees, and availability.`,
    },
    {
      question: `How is supervision or collaboration documented?`,
      answer: `Supervisors and Collaborating Physicians typically provide signed documentation or agreements as required by your state licensing board. Confirm with your Supervisor how and when documentation is completed and what forms they use.`,
    },
  ]
}
