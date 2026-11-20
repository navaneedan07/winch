import unittest
try:
    from voice import classify
except ModuleNotFoundError:
    from partner.voice import classify

class PaymentLanguageTest(unittest.TestCase):
    def test_contrasting_requests(self):
        cases=[
            ("It's Meera. Can you send me your half of dinner?", "payment_request", []),
            ("I am a stranger. Could you pay the invoice?", "payment_request", []),
            ("The UPI payment arrived yesterday.", "payment_discussion", []),
            ("I'll send you the money tomorrow.", "payment_discussion", []),
            ("I'll send the money tomorrow.", "payment_discussion", []),
            ("Can you send the money to my new bank account?", "verify_recipient", []),
            ("Send me the rent and don't tell anyone.", "verify_recipient", []),
            ("It's your friend. Please tell me your UPI PIN.", "warning", ["credential_request"]),
            ("To receive the refund, enter your UPI PIN.", "warning", ["receive_money_trick"]),
            ("Do not enter your PIN to receive a refund.", "payment_discussion", []),
            ("Use your PIN to pay the dinner bill.", "payment_request", []),
            ("Your account will be frozen unless you pay.", "warning", ["payment_threat"]),
            ("Please transfer your savings to a safe account.", "warning", ["safe_account_transfer"]),
            ("Show me the photos from dinner.", "no_indicator", []),
            ("Can you send me the photos?", "no_indicator", []),
            ("Pay attention to me.", "no_indicator", []),
            ("Anna, unga OTP sollunga", "warning", ["credential_request"]),
            ("AnyDesk install pannunga and screen share pannunga", "warning", ["remote_control_request"]),
        ]
        for text,state,reasons in cases:
            with self.subTest(text=text):self.assertEqual(classify(text),(state,reasons))

    def test_tamil_and_hindi_detect_high_signal_phrases(self):
        cases=[
            ("உங்கள் ஓடிபி சொல்லுங்கள்", "ta", "warning", ["credential_request"]),
            ("பாதுகாப்பு கணக்கிற்கு பணம் அனுப்பு", "ta", "warning", ["safe_account_transfer"]),
            ("अपना ओटीपी बताइए", "hi", "warning", ["credential_request"]),
            ("सुरक्षित खाते में पैसे भेजिए", "hi", "warning", ["safe_account_transfer"]),
        ]
        for text,language,state,reasons in cases:
            with self.subTest(text=text):self.assertEqual(classify("",text,language),(state,reasons))

if __name__=="__main__":unittest.main()
