export const POLICIES = ["privacy", "terms", "cancellation", "consent", "emergency"] as const;
export type Policy = (typeof POLICIES)[number];
type Text = readonly (readonly [string, string])[];

export const POLICY_TEXT: Record<Policy, { en: Text; ne: Text }> = {
  privacy: {
    en: [
      [
        "What we keep",
        "Your name, contact details, visits, what you tell the doctor, what the doctor records, prescriptions, reports you upload and bills.",
      ],
      [
        "Who can see it",
        "You, the family members you allow, and the doctor. The waiting-room screen shows token numbers only.",
      ],
      ["Email", "Emails say that something changed. They never contain your diagnosis, medicines or messages."],
      [
        "Your choices",
        "You can correct your details, stop managing a family profile, turn off visit emails and ask the clinic for a copy of your records. Medical records are kept for as long as the law asks the clinic to keep them.",
      ],
    ],
    ne: [
      [
        "हामी के राख्छौँ",
        "तपाईंको नाम, सम्पर्क, भेट, तपाईंले चिकित्सकलाई भनेको कुरा, चिकित्सकले लेखेको कुरा, औषधि, पठाएका रिपोर्ट र बिल।",
      ],
      ["कसले हेर्न सक्छ", "तपाईं, तपाईंले अनुमति दिएका परिवार र चिकित्सक। प्रतीक्षा कोठाको स्क्रिनमा टोकन नम्बर मात्र देखिन्छ।"],
      ["इमेल", "इमेलले केही बदलियो भनेर मात्र भन्छ। त्यसमा रोग, औषधि वा सन्देश हुँदैन।"],
      [
        "तपाईंको अधिकार",
        "तपाईं विवरण सच्याउन, परिवारको प्रोफाइल हटाउन, इमेल बन्द गर्न र अभिलेखको प्रति माग्न सक्नुहुन्छ। कानुनले तोकेको अवधिसम्म उपचार अभिलेख राखिन्छ।",
      ],
    ],
  },
  terms: {
    en: [
      [
        "What this app is for",
        "Booking visits, following the queue and reading what the doctor shares. It does not diagnose or suggest treatment.",
      ],
      [
        "Your account",
        "Give correct details and keep your password to yourself. Only add family members who agreed, or for whom you are the guardian.",
      ],
      ["Waiting times", "The queue and any time estimate can change. The doctor may see urgent patients first."],
    ],
    ne: [
      ["यो एप केका लागि", "भेटको समय लिन, लाइन हेर्न र चिकित्सकले साझा गरेको पढ्न। यसले रोग पत्ता लगाउँदैन वा उपचार सुझाउँदैन।"],
      [
        "तपाईंको खाता",
        "सही विवरण दिनुहोस् र पासवर्ड गोप्य राख्नुहोस्। सहमत भएका वा तपाईं अभिभावक भएका व्यक्तिलाई मात्र परिवारमा थप्नुहोस्।",
      ],
      ["पर्खने समय", "लाइन र अनुमानित समय बदलिन सक्छ। चिकित्सकले आकस्मिक बिरामीलाई पहिले हेर्न सक्नुहुन्छ।"],
    ],
  },
  cancellation: {
    en: [
      [
        "Changing or cancelling",
        "Open the visit in the app and choose a new time or cancel it, up to the time limit shown there. After that, contact the clinic.",
      ],
      ["If you miss a visit", "It is marked as missed. You can book again."],
      ["If the clinic closes", "We cancel or move the visit and tell you in the app and by email."],
    ],
    ne: [
      [
        "बदल्ने वा रद्द गर्ने",
        "एपमा भेट खोलेर देखाइएको समयसीमासम्म नयाँ समय छान्नुहोस् वा रद्द गर्नुहोस्। त्यसपछि क्लिनिकमा सम्पर्क गर्नुहोस्।",
      ],
      ["भेट छुटे", "त्यसलाई छुटेको भनेर राखिन्छ। फेरि समय लिन मिल्छ।"],
      ["क्लिनिक बन्द भए", "हामी भेट रद्द गर्छौँ वा सार्छौँ र एप तथा इमेलबाट खबर गर्छौँ।"],
    ],
  },
  consent: {
    en: [
      ["What you agree to", "The clinic stores your health details to care for you and to contact you about visits."],
      [
        "For family members",
        "Managing someone else's profile needs their agreement, or that of their guardian. You can stop at any time from the Family page.",
      ],
      ["Changing your mind", "Tell the clinic. Records already used for your care may have to be kept by law."],
    ],
    ne: [
      ["तपाईं केमा सहमत हुनुहुन्छ", "तपाईंको उपचार गर्न र भेटबारे खबर गर्न क्लिनिकले स्वास्थ्य विवरण राख्छ।"],
      ["परिवारका लागि", "अरूको प्रोफाइल हेर्न उहाँ वा उहाँका अभिभावकको सहमति चाहिन्छ। परिवार पृष्ठबाट जुनसुकै बेला छोड्न सकिन्छ।"],
      ["मन बदलिए", "क्लिनिकलाई भन्नुहोस्। उपचारमा प्रयोग भइसकेका अभिलेख कानुन अनुसार राख्नुपर्ने हुन सक्छ।"],
    ],
  },
  emergency: {
    en: [
      ["Do not use this app in an emergency", "Messages and priority requests may not be read right away."],
      [
        "Get help now",
        "Call an ambulance on 102 or go to the nearest hospital if someone has trouble breathing, chest pain, heavy bleeding, a fit, or cannot be woken.",
      ],
      [
        "Priority requests",
        "Asking to be seen sooner is for patients already waiting at the clinic. The doctor decides.",
      ],
    ],
    ne: [
      ["आपतकालमा यो एप प्रयोग नगर्नुहोस्", "सन्देश र प्राथमिकता अनुरोध तुरुन्त नपढिन सक्छ।"],
      [
        "अहिल्यै मद्दत लिनुहोस्",
        "सास फेर्न गाह्रो, छाती दुखाइ, धेरै रगत बग्ने, काम्ने वा बेहोस भए १०२ मा एम्बुलेन्स बोलाउनुहोस् वा नजिकको अस्पताल जानुहोस्।",
      ],
      ["प्राथमिकता अनुरोध", "यो क्लिनिकमा पर्खिरहेका बिरामीका लागि हो। निर्णय चिकित्सकले गर्नुहुन्छ।"],
    ],
  },
};
