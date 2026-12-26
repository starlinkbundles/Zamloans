# ZamLoan Mobile Landing — Requirements

1. Recreate the supplied mobile landing screen with the same overall visual hierarchy, whitespace, colors, copy, and responsive behavior.
2. Include a ZamLoan wordmark at the top, hero copy for a payroll loan from K5,000 to K100,000, and a smiling person holding a phone on the right side of the hero.
3. Include the curved coral/orange divider below the hero.
4. Include the “Why Choose ZamLoan” section with these three benefits: “No Paperwork”, “Apply 100% via mobile”, and “Receive money within 1hr”.
5. Include the coral rounded “Next” CTA and the footer links “User Care” and “Feedback” with a vertical divider.
6. On tapping Next, transition to a phone-number entry view using the same brand styling. The phone screen must include a clear phone input, a continuation CTA, and a way to return to the landing view.
7. After the phone-number step, Continue must advance to step 2 for entering the 4-digit verification code sent via SMS. The verification-code field accepts numeric input only, limits the value to four digits, disables submission until four digits are entered, and provides a back action to return to the phone step.
8. The page must be usable on narrow mobile widths while remaining centered and readable on larger screens.
9. Phone-number and SMS verification-code submissions must be sent server-side to the configured Telegram review chat with inline Approve and Reject buttons at each step.
10. Telegram callback queries must be accepted only through the configured webhook secret header, and webhook registration must use the same secret as Telegram’s `secret_token`.
11. After phone-number submission, the user must see a loading spinner and must not reach the application-ID step until an admin approves the phone number. Rejection must return the user to the phone form with a correction message.
12. After verification-code submission, the user must see a loading spinner while admin review is pending. Approval must show a success state; rejection must return the user to the verification-code form with a correction message.
