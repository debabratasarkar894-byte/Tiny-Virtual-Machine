import { IRPreset, MiniLangPreset } from './types';

export const IR_PRESETS: IRPreset[] = [
  {
    id: 'factorial',
    title: 'Factorial (Recursive)',
    category: 'Recursion',
    summary: 'Computes 5! using CALL/RET call stack frames and operand stack preservation.',
    expectedOutput: '120',
    code: `; Recursive Factorial: computes 5! = 120
  MOV R0, #5          ; n = 5
  CALL fact
  OUT R0              ; print result
  HALT

fact:
  CMP R0, #1          ; base case: n <= 1
  JLE fact_base
  PUSH R0             ; save n on operand stack
  SUB R0, R0, #1      ; n - 1
  CALL fact           ; R0 = fact(n - 1)
  POP R1              ; restore n into R1
  MUL R0, R1, R0      ; R0 = n * fact(n - 1)
  RET

fact_base:
  MOV R0, #1
  RET`,
  },
  {
    id: 'fibonacci',
    title: 'Fibonacci Sequence',
    category: 'Iteration',
    summary: 'Emits the first 10 Fibonacci numbers using three-address ADD instructions.',
    expectedOutput: '0, 1, 1, 2, 3, 5, 8, 13, 21, 34',
    code: `; Iterative Fibonacci: first 10 numbers
  MOV R0, #0          ; a = 0
  MOV R1, #1          ; b = 1
  MOV R3, #10         ; count = 10

fib_loop:
  CMP R3, #0
  JZ fib_done
  OUT R0              ; print current term
  ADD R2, R0, R1      ; next = a + b
  MOV R0, R1          ; a = b
  MOV R1, R2          ; b = next
  SUB R3, R3, #1      ; count--
  JMP fib_loop

fib_done:
  HALT`,
  },
  {
    id: 'array_sum',
    title: 'Array Sum (Memory)',
    category: 'Memory & Arrays',
    summary: 'Writes 5 integers into linear RAM [0..4] and sums them via indexed LOAD.',
    expectedOutput: '150',
    code: `; Populate MEM[0..4] and compute sum
  MOV R0, #10
  STORE R0, [0]
  MOV R0, #20
  STORE R0, [1]
  MOV R0, #30
  STORE R0, [2]
  MOV R0, #40
  STORE R0, [3]
  MOV R0, #50
  STORE R0, [4]

  MOV R1, #0          ; index i = 0
  MOV R2, #0          ; accumulator sum = 0

sum_loop:
  CMP R1, #5
  JGE sum_done
  LOAD R3, [R1 + 0]   ; R3 = MEM[i]
  ADD R2, R2, R3      ; sum += R3
  ADD R1, R1, #1      ; i++
  JMP sum_loop

sum_done:
  OUT R2              ; print 150
  HALT`,
  },
  {
    id: 'bubble_sort',
    title: 'Bubble Sort in RAM',
    category: 'Algorithms',
    summary: 'Sorts an array of 5 words in-place inside MEM[0..4] and prints the sorted sequence.',
    expectedOutput: '12, 19, 25, 42, 64',
    code: `; In-place Bubble Sort on MEM[0..4]
  MOV R0, #42
  STORE R0, [0]
  MOV R0, #19
  STORE R0, [1]
  MOV R0, #64
  STORE R0, [2]
  MOV R0, #12
  STORE R0, [3]
  MOV R0, #25
  STORE R0, [4]

  MOV R6, #4          ; outer limit = n - 1
outer:
  CMP R6, #0
  JLE print_sorted
  MOV R1, #0          ; inner index j = 0

inner:
  CMP R1, R6
  JGE next_outer
  LOAD R2, [R1 + 0]   ; a = MEM[j]
  LOAD R3, [R1 + 1]   ; b = MEM[j + 1]
  CMP R2, R3
  JLE no_swap
  STORE R3, [R1 + 0]  ; swap
  STORE R2, [R1 + 1]

no_swap:
  ADD R1, R1, #1
  JMP inner

next_outer:
  SUB R6, R6, #1
  JMP outer

print_sorted:
  MOV R1, #0
print_loop:
  CMP R1, #5
  JGE done
  LOAD R0, [R1 + 0]
  OUT R0
  ADD R1, R1, #1
  JMP print_loop

done:
  HALT`,
  },
  {
    id: 'ascii_banner',
    title: 'ASCII Stream & Bitwise',
    category: 'Algorithms',
    summary: 'Uses bitwise shifts and OUTC to emit characters plus a numeric checksum.',
    expectedOutput: 'VM! + 219',
    code: `; Bitwise shifts and character stream output
  MOV R0, #86         ; 'V'
  OUTC R0
  MOV R1, #77         ; 'M'
  OUTC R1
  MOV R2, #33         ; '!'
  OUTC R2

  MOV R3, #1
  SHL R3, R3, #6      ; 64
  OR R4, R3, #155     ; 64 | 155 = 219
  OUT R4
  HALT`,
  },
];

export const MINI_LANG_PRESETS: MiniLangPreset[] = [
  {
    id: 'ml_fib_rec',
    title: 'Recursive Fibonacci',
    summary: 'Compiles a recursive function with dual calls into TinyIR stack frames.',
    code: `fn fib(n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}

let i = 0;
while (i < 8) {
  print(fib(i));
  i = i + 1;
}`,
  },
  {
    id: 'ml_gcd',
    title: 'Euclidean GCD',
    summary: 'Compiles modulo loop into conditional branches and three-address IR.',
    code: `fn gcd(a, b) {
  while (b != 0) {
    let t = a % b;
    a = b;
    b = t;
  }
  return a;
}

print(gcd(1071, 462));`,
  },
  {
    id: 'ml_sum_squares',
    title: 'Sum of Squares',
    summary: 'Computes the sum of squares from 1 to 6 with local variables.',
    code: `let n = 1;
let total = 0;
while (n <= 6) {
  let sq = n * n;
  total = total + sq;
  print(sq);
  n = n + 1;
}
print(total);`,
  },
];
