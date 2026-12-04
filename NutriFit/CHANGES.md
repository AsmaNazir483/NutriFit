# What changed in this version
- No more demo user (Emily). A visitor who is not logged in sees a Welcome page with "Log in" and "Create an account".
- After sign-up, a one-time Welcome form asks for age, height, weight, target weight, goal, activity level and diet.
  The dashboard then greets the user by name ("Good evening, Asma") and shows only their own data.
- Dates everywhere (dashboard date chip, meals, vitals, sleep, workouts) use the real current date.
- Dashboard numbers (steps, calories burned, weight, BMI, charts) come from the user's real data. "Log steps" button added.
- Backend: new column profiles.onboarded and the profile email now also updates the login email.
  Run `npm run setup` once in /backend after copying (it adds the column; it will not delete data).
