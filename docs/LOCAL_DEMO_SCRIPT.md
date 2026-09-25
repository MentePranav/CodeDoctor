# CodeDoctor — Local Demo Script (Step-by-Step)

This script provides an exact, step-by-step walkthrough for demonstrating the CodeDoctor platform locally. It is designed for live walkthroughs, stakeholder demos, and recording product video demonstrations.

---

## Prerequisites

Ensure Demo Mode is active in `.env.local`:
```bash
CODEDOCTOR_DEMO_MODE=true
NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE=true
```

Start the application:
```bash
npm run dev
```

Open browser to `http://localhost:3000`.

---

## 1. Landing & Navigation

1. **Open Landing Page** (`/`):
   - Notice the top amber banner: `DEMO MODE — Simulated execution active. Real Docker sandbox and remote Supabase are not active.`
   - Point out the branding, value proposition (*"An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself."*), and top navigation links.

2. **Navigate to Compiler IDE** (`/doctor`):
   - Click **Launch IDE** or navigate to `/doctor`.

---

## 2. Standard Compiler Experience (CodeDoctor OFF)

3. **Demonstrate Quiet Compiler Mode**:
   - Verify the **CodeDoctor Toggle** is **OFF**.
   - Explain: *"When CodeDoctor is OFF, the student gets a clean, distraction-free compiler/IDE experience with zero unprompted AI interruptions, zero popups, and zero background AI costs."*
   - Enter standard C code (e.g. `printf("Hello, CodeDoctor!\n");`).
   - Click **Run Code**.
   - Point out that standard output is rendered in the console cleanly without diagnosis cards.

---

## 3. Pedagogical Diagnosis & Code Health (CodeDoctor ON)

4. **Activate CodeDoctor Mode**:
   - Flip the **CodeDoctor Toggle** to **ON**.
   - Notice the turquoise glow and AI mode indicator.

5. **Load Broken Beginner C Example**:
   - Click the **Broken scanf (Demo)** preset button (or paste the code below):
   ```c
   #include <stdio.h>

   int main() {
       int number;

       scanf("%d", number);

       printf("%d\n", number);

       return 0;
   }
   ```

6. **Run Broken Code**:
   - Click **Run Code**.
   - Observe the execution result: `runtime_error` (Exit Code 139) with simulated output: `Segmentation fault (core dumped)`.

7. **Generate Root-Cause Diagnosis**:
   - Click **Diagnose with CodeDoctor**.
   - Point out the structured Pedagogical Diagnosis:
     - **Bug Category**: `Misunderstood API`
     - **Severity**: `Critical`
     - **Underlying Concept**: `Pointers & Memory Addresses`
     - **Pedagogical Explanation**: Guides the student on the difference between a variable's value and its memory address without directly writing the code for them.
     - **Misconception Detection**: Specifically flags *"Variable Value vs Memory Address"*.

8. **Inspect Code Health Report**:
   - Click the **Code Health Report** tab.
   - Show the 5-dimension evaluation:
     - *Syntax*: Healthy
     - *Logic*: Warning
     - *Memory Safety*: Error (Passing uninitialized integer to pointer parameter)
     - *Readability*: Healthy
     - *Efficiency*: Healthy

---

## 4. Progressive Socratic Hints

9. **Step through Progressive Hints (Levels 1 to 4)**:
   - **Request Hint 1 (NUDGE)**:
     - Socratic Question: *"Think about what scanf needs in order to store a value into 'number'."*
   - **Request Hint 2 (CONCEPT)**:
     - Rule Refresher: *"In C, scanf requires a memory location (address) to write input into, rather than the variable's current value."*
   - **Request Hint 3 (GUIDANCE)**:
     - Structural Direction: *"What operator in C gives you the memory address of 'number' so scanf can write into it?"*
   - **Request Hint 4 (NEAR_SOLUTION)**:
     - Target Area: *"Look at the second argument of scanf. Prefix 'number' with the address-of operator '&' so scanf receives its address."*
   - Note: Mention that the engine enforces strict sequential unlocking (Hint 1 → Hint 2 → Hint 3 → Hint 4) and prevents skips.

---

## 5. Teach Me This

10. **Highlight Code Fragment**:
    - In the code editor, select the text `&number` or `scanf`.
    - Click the **Teach Me This** tooltip/button.

11. **Socratic Concept Breakdown**:
    - Modal opens with a tailored explanation of the address-of operator `&`.
    - Click **Explain More** to view the deeper memory model walkthrough.
    - Close the modal.

---

## 6. Reveal Solution & Code Fix

12. **Reveal Solution (Explicit Confirmation)**:
    - Click **Reveal Solution**.
    - Confirm the modal dialog acknowledging that revealing the full solution records a solution-assisted event in the student profile.
    - View the full code fix: `scanf("%d", &number);` along with the complete rationale.

13. **Apply the Fix & Re-run**:
    - Modify the code to include `&number` (or click **Fixed scanf (Demo)**):
    ```c
    #include <stdio.h>

    int main() {
        int number;

        scanf("%d", &number);

        printf("Received: %d\n", number);

        return 0;
    }
    ```
    - Click **Run Code** with input `42`.
    - Observe clean execution (Exit Code 0), output `Received: 42`, and the green success banner linking to Progress.

---

## 7. Knowledge Model & Learning Analytics

14. **Visit Progress Tracking** (`/progress`):
    - View the student's mastery dashboard across concepts:
      - Variables (91%)
      - Conditions (86%)
      - Loops (92%)
      - Functions (73%)
      - Arrays (81%)
      - Strings (64%)
      - Pointers (43%)
      - Memory (31%)
    - Show recent learning events and trend indicators.

15. **Visit Curriculum Topics** (`/topics`):
    - Explore the C curriculum graph from Variables to Dynamic Memory.
    - View concept prerequisites and unlock statuses.

16. **Visit Personalized Learning Path** (`/dashboard`):
    - View the AI recommendation engine prioritizing *Pointers & Memory Addresses* next based on the student's observed misconception and prerequisite mastery.

---

## 8. Security Center & Infrastructure Truthfulness

17. **Visit Security Center** (`/security`):
    - Walk through the transparent defense-in-depth posture:
      - Account Security: `PASS (TEST_VERIFIED)`
      - Data Isolation: `PASS (TEST_VERIFIED)`
      - Execution Sandbox: `PASS (STATICALLY_VERIFIED)`
    - **Highlight Infrastructure Honesty**:
      - Real Docker Sandbox: Honestly displayed as `BLOCKED (BLOCKED)` with Windows environment constraint notes.
      - Remote Supabase RLS: Honestly displayed as `NOT_VERIFIED` pending cloud provisioning.
      - Emphasize that Demo Mode never fakes security certifications.

---

## 9. Resetting Demo State

18. **Reset Demo Data**:
    - Click **Reset Demo State** in the top banner.
    - Confirm all submissions, diagnoses, and hint state reset cleanly to fresh defaults.
