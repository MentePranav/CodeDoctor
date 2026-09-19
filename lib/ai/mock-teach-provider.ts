import type { ITeachProvider, TeachInput } from "./provider.interface";
import type { AITeachResponse } from "@/lib/validation";

/**
 * Deterministic Safe Mock Teach Provider for development and automated testing.
 * Provides pedagogical explanations for common programming patterns and syntax.
 */
export class MockTeachProvider implements ITeachProvider {
  async explain(input: TeachInput): Promise<AITeachResponse> {
    const selected = input.selectedCode.trim();
    const isDeep = input.detailLevel === "deep";

    // Pattern 1: Address-of operator (&var)
    if (selected.startsWith("&") || selected.includes("&")) {
      const varName = selected.replace(/^[&*]+/, "").trim() || "variable";
      return {
        explanation: isDeep
          ? `In C, the '&' symbol is the address-of operator. Writing '${selected}' evaluates to the exact hexadecimal memory location where '${varName}' is stored in RAM, rather than the value inside it. Functions like scanf() or pointer initializers require this address so they know where to write or point in physical memory.`
          : `'${selected}' gives the memory address of '${varName}'. It tells the computer where '${varName}' is located in memory, rather than the data value it currently holds.`,
        keyPoints: [
          `'&' is called the address-of operator.`,
          `'${selected}' returns the location (memory address) where '${varName}' is stored.`,
          `Functions like scanf() require memory addresses to store user input.`,
        ],
        example: `int ${varName} = 10;\nprintf("Address: %p\\n", (void*)&${varName});`,
        commonMistake: `Confusing the value of a variable ('${varName}') with its address ('&${varName}').`,
      };
    }

    // Pattern 2: Pointer dereference (*ptr)
    if (selected.startsWith("*") || selected.includes("*ptr") || selected.includes("*p")) {
      const ptrName = selected.replace(/^[&*]+/, "").trim() || "ptr";
      return {
        explanation: isDeep
          ? `The '*' symbol when used on an existing pointer is the dereference operator (or indirection operator). '${selected}' follows the memory address stored inside '${ptrName}' and accesses or modifies the actual value sitting in that memory cell.`
          : `'${selected}' dereferences the pointer '${ptrName}'. It follows the memory address stored in '${ptrName}' to access the actual value stored at that location.`,
        keyPoints: [
          `'*' is the dereference operator when applied to a pointer variable.`,
          `'${ptrName}' holds an address; '${selected}' retrieves the value located at that address.`,
          `Modifying '${selected}' changes the value of the original variable being pointed to.`,
        ],
        example: `int x = 42;\nint *${ptrName} = &x;\nprintf("%d\\n", *${ptrName}); // prints 42`,
        commonMistake: `Dereferencing a pointer that contains NULL or an uninitialized address causes a Segmentation Fault.`,
      };
    }

    // Pattern 3: scanf
    if (selected.includes("scanf")) {
      return {
        explanation: isDeep
          ? `The scanf() function reads formatted input from the standard input stream (keyboard). It parses characters according to format specifiers (like %d for integers) and requires memory addresses (pointers) as destination arguments so it can directly write the parsed values into your variables.`
          : `scanf() is a C library function that reads input from the user and writes the parsed value into the specified variable's memory address.`,
        keyPoints: [
          `scanf reads input from standard input according to the format specifier.`,
          `It requires destination arguments to be memory addresses (using '&' for primitive variables).`,
          `Returns the number of successfully scanned items.`,
        ],
        example: `int age;\nscanf("%d", &age); // reads integer into age`,
        commonMistake: `Forgetting the '&' before primitive variable names, which causes scanf to write to an invalid memory location.`,
      };
    }

    // Pattern 4: printf
    if (selected.includes("printf")) {
      return {
        explanation: isDeep
          ? `printf() is the formatted output function from stdio.h in C. It substitutes values into format specifiers (like %d, %s, %f) within the format string and prints the result to standard output.`
          : `printf() formats and prints text and variables to the screen (standard output).`,
        keyPoints: [
          `printf prints text to standard output.`,
          `Uses format specifiers like %d for integers, %f for floats, and %s for strings.`,
          `Unlike scanf, printf needs the value of the variable, not its address.`,
        ],
        example: `int score = 100;\nprintf("Score: %d\\n", score);`,
        commonMistake: `Passing an address '&score' to printf when printing a value, which will print an address instead of the number.`,
      };
    }

    // Pattern 5: For loop
    if (selected.includes("for") && (selected.includes(";") || selected.includes("int i"))) {
      return {
        explanation: isDeep
          ? `A for loop in C manages repetitive iteration with three coordinated clauses: initialization (runs once before the loop), condition (checked before each iteration), and increment/update (executed at the end of each iteration).`
          : `A for loop repeats a block of code a specific number of times by initializing a counter, testing a condition, and updating the counter after each iteration.`,
        keyPoints: [
          `Initialization: Sets the starting value of the loop counter (e.g. int i = 0).`,
          `Condition: The loop runs as long as this expression evaluates to true (e.g. i < n).`,
          `Update: Increments or decrements the counter after each pass (e.g. i++).`,
        ],
        example: `for (int i = 0; i < 5; i++) {\n    printf("%d ", i);\n}`,
        commonMistake: `Using '<= arraySize' instead of '< arraySize', which causes an off-by-one out-of-bounds error.`,
      };
    }

    // Pattern 6: Increment operator (i++ / ++i)
    if (selected === "i++" || selected === "++i" || selected.includes("++")) {
      return {
        explanation: isDeep
          ? `The '++' operator is the increment operator. It adds 1 to the variable's value. In postfix form (i++), the expression evaluates to the original value and then increments; in prefix form (++i), it increments first and evaluates to the new value.`
          : `'${selected}' adds 1 to the variable. It is a shorthand for writing 'i = i + 1'.`,
        keyPoints: [
          `'++' increases the variable's value by 1.`,
          `'i++' is equivalent to 'i = i + 1' or 'i += 1'.`,
          `Often used in loop headers to progress through iterations.`,
        ],
        example: `int count = 0;\ncount++; // count is now 1`,
        commonMistake: `Assuming postfix i++ and prefix ++i behave identically when used inside complex expressions.`,
      };
    }

    // Pattern 7: malloc / free
    if (selected.includes("malloc") || selected.includes("free")) {
      return {
        explanation: isDeep
          ? `malloc() requests a block of raw uninitialized memory of the specified byte size from the system heap at runtime, returning a pointer to the start of the block. free() returns that allocated memory back to the operating system when you are done.`
          : `malloc() allocates dynamic memory on the heap at runtime, while free() releases that allocated memory when finished.`,
        keyPoints: [
          `malloc(size) allocates memory on the heap and returns a pointer.`,
          `Returns NULL if the system has insufficient memory.`,
          `Always pair every malloc() with free() to prevent memory leaks.`,
        ],
        example: `int *arr = malloc(10 * sizeof(int));\n// ... use arr ...\nfree(arr);`,
        commonMistake: `Using memory after calling free() (use-after-free) or forgetting to free memory (memory leak).`,
      };
    }

    // Pattern 8: Default fallback explanation
    return {
      explanation: isDeep
        ? `The selected code fragment '${selected}' represents a statement or expression in ${input.language.toUpperCase()}. It performs an operational step in your program's control flow and state management.`
        : `'${selected}' is a ${input.language.toUpperCase()} code construct that executes a specific step in your program.`,
      keyPoints: [
        `Snippet: '${selected}'`,
        `Language: ${input.language.toUpperCase()}`,
        `Executes within the local block scope of your function.`,
      ],
      example: undefined,
      commonMistake: undefined,
    };
  }
}
