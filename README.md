# Memory Allocation Simulator (DSA2-P018)

## Project Introduction

The Memory Allocation Simulator is an interactive web application that shows how an operating system places processes into memory using three classic algorithms: **First Fit**, **Best Fit** and **Worst Fit**. The user builds a memory layout, sends process requests, releases processes, and watches memory usage, fragmentation and algorithm comparison update immediately.

## Problem Statement

When a process needs memory, the operating system must choose one free area for it. Different choices lead to different amounts of wasted and scattered free memory. This project simulates the choice made by each algorithm so that their behaviour and results can be seen and compared fairly.

## Objectives

- Let the user configure total memory and divide it into blocks of different sizes.
- Implement First Fit, Best Fit and Worst Fit correctly and independently.
- Allocate and deallocate processes and show the result visually.
- Reject invalid input and requests that cannot be satisfied.
- Calculate and explain external fragmentation.
- Compare the three algorithms on exactly the same configuration and requests without disturbing the real simulation.

## Technologies Used

- HTML (structure)
- CSS (styling and responsive layout)
- Vanilla JavaScript (all logic)

No frameworks, libraries, servers or databases are used.

## Memory Model

- Memory is divided into blocks. All block sizes must add up exactly to the total memory.
- A block can hold several processes, placed one after another. The leftover space of a block is its **free space** (one free piece per block).
- When a process is deallocated, its size is added back to the free space of its block.
- All sizes are whole numbers in KB.
- A request is rejected if no single block has enough free space for it.

## Algorithms

For each request, only blocks whose free space is at least the process size are candidates.

- **First Fit:** scan the blocks from Block 1 and use the first candidate. It is fast because it stops at the first match.
- **Best Fit:** use the candidate with the smallest free space. It leaves the smallest leftover but tends to create many tiny unusable pieces.
- **Worst Fit:** use the candidate with the largest free space, hoping the leftover will still be big enough to use.

If two blocks tie for Best Fit or Worst Fit, the block with the lower number is used.

## External Fragmentation

Free memory is spread over several blocks, but a process needs one piece big enough for it. In this project:

`External fragmentation = Free memory - Largest free piece`

If all free memory is in one piece the value is 0. The percentage shown is `External fragmentation / Free memory * 100`. Unused space inside a block that already holds a process is not counted as a lost piece; it is just free space that later processes can use.

## Data Structures Used

- **Array of block objects:** `{ number, size, processes }`
- **Array of process objects inside each block:** `{ key, id, size }`
- **Array of request records:** `{ key, id, size, algorithm, status, blockNumber, detail }` where status is Allocated, Failed or Deallocated.
- **Array of events:** `{ type: 'allocate' | 'deallocate', ... }` recording every operation in order, so the comparison can replay them for each algorithm on a fresh copy of the initial blocks.

## How to Run

1. Open the `memory-allocation-simulator` folder.
2. Double-click `index.html` (or open it in any modern browser).

No installation or internet connection is needed.

## How to Use

1. In **Memory Configuration** set total memory, then add blocks until the whole memory is divided.
2. In **Process Management** choose an algorithm, enter a process ID and size, and click **Allocate**.
3. To release memory, select a process (from the list or by clicking it in **Memory Visualization**) and click **Deallocate**.
4. Read the statistics on the **Dashboard** and the results in **Algorithm Comparison**.
5. Use **Reset Simulation** to clear processes but keep the blocks. Memory configuration can only be changed while no requests exist.

## Sample Test Cases

**Test 1 – Basic comparison.** Total 1700 KB, blocks 100, 500, 200, 300, 600. Requests P1=212, P2=417, P3=112, P4=426.

| Algorithm | P1 | P2 | P3 | P4 | Free memory | External fragmentation |
|-----------|----|----|----|----|-------------|------------------------|
| First Fit | Block 2 | Block 5 | Block 2 | Failed | 959 KB | 659 KB |
| Best Fit  | Block 4 | Block 2 | Block 3 | Block 5 | 533 KB | 359 KB |
| Worst Fit | Block 5 | Block 2 | Block 5 | Failed | 959 KB | 659 KB |

**Test 2 – Fragmentation failure.** Total 1000 KB, blocks 400 and 600. Allocate A=300 and B=300 with Best Fit (A goes to Block 1, B goes to Block 2). Free memory is 400 KB (100 KB + 300 KB), but a request C=350 needs 350 KB in one block and fails because of external fragmentation.

**Test 3 – Deallocation.** Continue Test 2: deallocate A. Free memory becomes 700 KB and C=350 can now be allocated.

**Test 4 – Invalid input.** Try an empty value, `0`, `-5`, `abc`, `1.5` as a size; a duplicate process ID; a process larger than every block; deallocating an already released process. Each is rejected with a clear message and memory is unchanged.

## Conclusion

The simulator demonstrates that no allocation algorithm is best in every situation. Best Fit often accepts more requests, but it can leave small scattered pieces; First Fit is the simplest and fastest; Worst Fit keeps larger leftovers but can use up the biggest blocks early. The comparison section uses identical input for every algorithm, so the differences shown come only from the algorithm itself.

