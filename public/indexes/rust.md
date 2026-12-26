# Rust Mastery: Zero to Advanced Roadmap & Complete Topic Index

Rust is a compiled, statically typed systems language that gives you C-like speed and control with memory safety guaranteed at compile time, with no garbage collector. This doc has a phased roadmap, a complete numbered topic index with checkboxes (small topics included), an A–Z quick index and a resource list.

## How to use this roadmap

You can go from zero to advanced Rust in about 10–12 months at 1–2 hours a day. Rust has a steeper start than Python because the compiler is strict about ownership and borrowing, but that strictness is exactly what teaches you. If you have never programmed before, do Phases 0–2 of the Python roadmap first (about 2–3 months); Rust will then feel much smoother.

- **Roadmap** (next section) gives the order, the time per phase, a project and a checkpoint for each phase.
- **Complete topic index** lists every Rust topic in numbered sections you can tick off.
- **A–Z quick index** is an alphabetical lookup that points each term to its section.

Study method that works:

1. Type every example yourself. Never copy-paste.
2. Read each compiler error in full. Rust’s messages usually explain the fix; `rustc --explain E0382` gives a longer lesson on any error code.
3. Do small exercises daily (Rustlings is built for this), then build projects.
4. Draw ownership: who owns each value, who borrows it, and for how long.
5. Explain each concept out loud in two sentences. If you can’t, learn it again.
6. Read real code: the standard library source and popular crates on GitHub.
7. Fight the borrow checker on purpose; don’t reach for `.clone()` or `unsafe` to make errors go away until you understand why the error appeared.

Topics marked *(advanced)* can be skipped on a first pass.

## Roadmap

Each phase ends with a project and a checkpoint. Section numbers (§1, §2 …) point to the Complete topic index.

### Phase 0 — Setup (week 1)

- Learn: installing Rust with rustup, Cargo, running Hello world, editor with rust-analyzer, reading docs. Index §1–§2.
- Project: a program that prints your name and today’s greeting.
- Checkpoint: you can create, build and run a project with `cargo new`, `cargo run` and `cargo check`.

### Phase 1 — Fundamentals (weeks 2–6)

- Learn: syntax, variables and mutability, scalar types, tuples and arrays, operators, control flow, functions. Index §3–§9.
- Project: temperature converter, number-guessing game, FizzBuzz, Fibonacci generator.
- Checkpoint: write loops, conditionals and functions without looking things up.

### Phase 2 — Ownership and data modelling (weeks 7–14)

- Learn: ownership, references and borrowing, slices, `String` vs `&str`, structs, enums, `Option`, pattern matching, collections, error handling. Index §10–§17.
- Project: command-line to-do list, word-frequency counter, contact book saved to a file.
- Checkpoint: explain move vs copy vs borrow, and fix any simple borrow-checker error yourself.

### Phase 3 — Idiomatic Rust (weeks 15–22)

- Learn: modules and crates, generics, traits, lifetimes, closures, iterators, smart pointers, testing, the standard library. Index §18–§26.
- Project: a small library crate with unit and integration tests; a text-adventure engine using traits; a mini `grep` clone.
- Checkpoint: write a generic function with trait bounds, a struct with a lifetime parameter and an iterator chain from scratch.

### Phase 4 — Professional tooling and real programs (weeks 23–28)

- Learn: file and network I/O, CLI apps, serde, logging, error crates, documentation, clippy, rustfmt, CI, publishing a crate. Index §27, §34–§35.
- Project: a CLI tool with `clap`, `serde` config, proper errors, tests and a README, published to crates.io (or built as a release binary).
- Checkpoint: anyone can clone your repo and run `cargo test` and `cargo run` with no setup.

### Phase 5 — Advanced Rust (weeks 29–40)

- Learn: concurrency, async/await, unsafe Rust and FFI, macros, advanced traits and types, performance and memory, design patterns. Index §28–§33, §37.
- Project: multi-threaded web crawler, async chat server with Tokio, a declarative macro library, a safe wrapper around a C library.
- Checkpoint: explain `Send` and `Sync`, why `Pin` exists, and when `unsafe` is justified.

### Phase 6 — Specialization (week 41 onward)

Pick one track first. Index §36, §38.

- Systems and CLI tools: file utilities, shells, parsers, OS-level programming.
- Web backend: Axum or Actix Web, SQL with sqlx, REST APIs, deployment.
- WebAssembly: wasm-bindgen, Yew, Leptos, running Rust in the browser.
- Embedded and IoT: `no_std`, Embassy, microcontrollers, Raspberry Pi.
- Game development: Bevy, macroquad.
- Networking, security and blockchain: protocols, cryptography, Solana, Substrate.
- Data, tooling and AI: Polars, ndarray, Candle, writing Python extensions with PyO3.
- Capstone: one large, tested, deployed project that you can show in an interview.

## Complete topic index

This index covers 38 areas of Rust. Tick each box once you can use the topic without help.

### §1 Getting started

- [ ] What Rust is: compiled, statically typed, memory-safe without a garbage collector, zero-cost abstractions
- [ ] History: Graydon Hoare, Mozilla, Rust 1.0 in 2015, the Rust Foundation
- [ ] Where Rust is used: systems, browsers, OS kernels, web backends, CLI tools, embedded, WebAssembly, blockchain, game engines
- [ ] Rust compared with C, C++, Go and Python
- [ ] Installing with rustup; toolchains (stable, beta, nightly); `rustup update`; components (clippy, rustfmt, rust-src)
- [ ] Editions: 2015, 2018, 2021, 2024, and what an edition changes
- [ ] `rustc` vs `cargo`; compiling and running Hello, world
- [ ] How compilation works: source → HIR → MIR → LLVM → machine code; debug vs release builds
- [ ] Editors: VS Code with rust-analyzer, RustRover, Neovim, Zed
- [ ] Learning resources: The Rust Book, Rust by Example, Rustlings, std docs, docs.rs
- [ ] The Rust Playground
- [ ] Reading compiler errors and warnings; `rustc --explain`

### §2 Cargo and project basics

- [ ] `cargo new`, `init`, `build`, `run`, `check`, `test`, `doc`, `clean`, `fmt`, `clippy`
- [ ] `Cargo.toml`: `[package]`, `[dependencies]`, `[dev-dependencies]`, `[build-dependencies]`
- [ ] `Cargo.lock`: why binaries commit it
- [ ] crates.io; `cargo add`; version requirements and semantic versioning (caret, tilde, exact)
- [ ] Project layout: `src/main.rs`, `src/lib.rs`, `src/bin/`, `tests/`, `examples/`, `benches/`
- [ ] The `target` directory and build artifacts
- [ ] Profiles: `dev` and `release`; `opt-level`; LTO; `codegen-units`; `panic = abort`
- [ ] Features and optional dependencies (first look)
- [ ] Workspaces (first look)
- [ ] `cargo install` for command-line tools; `cargo doc --open`

### §3 Basic syntax

- [ ] Statements vs expressions; the last expression is the return value
- [ ] Semicolons and what they change
- [ ] Comments: `//`, `/* */`, doc comments `///` and `//!`
- [ ] Identifiers and naming conventions: snake\_case, CamelCase, SCREAMING\_SNAKE\_CASE
- [ ] Keywords and reserved keywords; raw identifiers `r#`
- [ ] The `main` function; `main` returning `Result`
- [ ] Printing: `println!`, `print!`, `eprintln!`, `format!`, `write!`
- [ ] Format specifiers: `{}`, `{:?}`, `{:#?}`, width, alignment, precision, `{:x}`, `{:b}`, `{:e}`, named and inline arguments `{x}`
- [ ] Common macros: `vec!`, `assert!`, `assert_eq!`, `dbg!`, `todo!`, `unimplemented!`, `unreachable!`, `panic!`
- [ ] Attributes: `#[...]` and `#![...]`; `#[derive]`, `#[allow]`, `#[cfg]`
- [ ] The prelude: what is in scope by default

### §4 Variables and mutability

- [ ] `let` bindings; immutable by default
- [ ] `mut` and mutable bindings
- [ ] Shadowing vs mutation; shadowing can change the type
- [ ] Constants with `const`; statics with `static`; `static mut` and why it is unsafe
- [ ] Type annotations and type inference
- [ ] Unused variables and the leading underscore `_x`; the `_` wildcard
- [ ] Scope and blocks; block expressions
- [ ] Deferred initialization
- [ ] Destructuring `let` (first look)

### §5 Scalar data types

- [ ] Integers: `i8` to `i128`, `u8` to `u128`, `isize`, `usize`; ranges and defaults
- [ ] Integer literals: `1_000`, `0xff`, `0o77`, `0b1010`, byte literal `b'A'`, type suffixes `10u8`
- [ ] Overflow: panic in debug, wrap in release; `wrapping_*`, `checked_*`, `saturating_*`, `overflowing_*`
- [ ] Floats: `f32`, `f64`; NaN and infinity; comparison pitfalls; `PartialEq` vs `Eq`
- [ ] `bool`
- [ ] `char`: a 4-byte Unicode scalar value
- [ ] Casting with `as`: truncation, sign changes; `From`/`Into`; `TryFrom`/`TryInto`
- [ ] The unit type `()` and the never type `!`
- [ ] Number methods: `abs`, `pow`, `powi`, `powf`, `sqrt`, `min`, `max`, `clamp`, `rem_euclid`, `signum`, `count_ones`, `leading_zeros`
- [ ] `std::f64::consts` (PI, E) and `i32::MAX`, `u64::MIN` style constants
- [ ] `NonZero` integer types *(advanced)*

### §6 Compound types

- [ ] Tuples: creating, indexing `.0`, destructuring, the unit tuple
- [ ] Arrays `[T; N]`: fixed size, `[0; N]` initialization, indexing, bounds checks and panics
- [ ] Multi-dimensional arrays
- [ ] Slices `&[T]` (first look)
- [ ] Array methods: `len`, `iter`, `contains`, `first`, `last`
- [ ] Type aliases with `type`

### §7 Operators

- [ ] Arithmetic `+ - * / %`; integer division truncates; `%` with negative numbers
- [ ] Comparison `== != < > <= >=`; no chained comparisons
- [ ] Logical `&& || !` with short-circuiting
- [ ] Bitwise `& | ^ ! << >>`
- [ ] Compound assignment `+= -= *= /= %= &= |= ^= <<= >>=`
- [ ] Range operators `..`, `..=`, `a..`, `..b`
- [ ] Operator precedence and associativity
- [ ] No implicit numeric conversion: both sides must have the same type
- [ ] Reference `&` and dereference `*`
- [ ] Operator overloading through `std::ops` (see §20)
- [ ] The `?` operator (see §17)

### §8 Control flow

- [ ] `if`, `else if`, `else`; `if` is an expression; conditions must be `bool`
- [ ] `loop`; `break` with a value; `continue`
- [ ] Loop labels `'outer`
- [ ] `while` and `while let`
- [ ] `for` over ranges and collections
- [ ] `.iter()`, `.iter_mut()`, `.into_iter()` and what each borrows or moves
- [ ] `enumerate`, `rev`, `step_by`, `zip` in loops
- [ ] `if let` and `let else`
- [ ] Let chains (2024 edition)
- [ ] `match` (see §15)
- [ ] Early `return`

### §9 Functions

- [ ] `fn` syntax; parameter types are required; return type after `->`
- [ ] Returning the last expression vs `return`
- [ ] Returning multiple values with tuples
- [ ] Nested functions
- [ ] Function pointers `fn(i32) -> i32`
- [ ] Diverging functions that return `!`
- [ ] `const fn`
- [ ] Recursion, stack overflow, no guaranteed tail-call optimization
- [ ] No default arguments and no overloading: use `Option`, builders or traits instead
- [ ] Function attributes: `#[inline]`, `#[must_use]`, `#[deprecated]`
- [ ] Doc comments for functions with examples (doctests)

### §10 Ownership

- [ ] Stack vs heap memory; why ownership exists
- [ ] The three ownership rules: each value has one owner; one owner at a time; the value is dropped when the owner goes out of scope
- [ ] Scope and `Drop`; drop order of variables and struct fields
- [ ] Move semantics: assignment and passing to functions move ownership
- [ ] `Copy` types (integers, floats, `bool`, `char`, tuples of `Copy`) vs move types (`String`, `Vec`, `Box`)
- [ ] `Clone` and `.clone()`: explicit deep copies, and their cost
- [ ] Ownership and functions: giving and returning ownership
- [ ] Partial moves out of structs and tuples
- [ ] Use-after-move errors and how to fix them
- [ ] Moving in loops and closures
- [ ] `std::mem::swap`, `replace`, `take`
- [ ] `Option::take` and moving out of `&mut` references
- [ ] RAII: resources freed when values drop (files, locks, sockets)
- [ ] `drop()` and `std::mem::forget`

### §11 References and borrowing

- [ ] References `&T` (shared) and `&mut T` (exclusive)
- [ ] Borrowing rules: many `&T` or exactly one `&mut T`, never both
- [ ] Non-lexical lifetimes (NLL): a borrow ends at its last use
- [ ] Dangling references and why Rust prevents them
- [ ] Dereferencing `*r`; auto-dereferencing for method calls
- [ ] Reborrowing
- [ ] Borrowing parts of a struct (disjoint field borrows)
- [ ] Common borrow-checker errors: E0382, E0499, E0502, E0505, E0506, E0597, E0716
- [ ] Fixing borrow errors: restructure code, shorten borrows, clone, indices instead of references, split borrows
- [ ] Interior mutability preview (see §24)
- [ ] Raw pointers preview (see §30)
- [ ] `ref` and `ref mut` in patterns

### §12 Slices and strings

- [ ] String slices `&str`; string literals are `&'static str`
- [ ] `String`: growable, owned, UTF-8
- [ ] `String` vs `&str`: when to use which; prefer `&str` in function parameters
- [ ] Creating strings: `String::new`, `String::from`, `.to_string()`, `.to_owned()`, `format!`, `into()`
- [ ] Appending: `push`, `push_str`, `+` (and why it moves), `+=`, `format!`
- [ ] UTF-8 in Rust: bytes vs `char`s vs grapheme clusters; no direct indexing `s[0]`
- [ ] Slicing strings by byte ranges and char-boundary panics
- [ ] Iterating: `.chars()`, `.bytes()`, `.char_indices()`, `.lines()`, `.split_whitespace()`
- [ ] Searching and testing: `contains`, `starts_with`, `ends_with`, `find`, `rfind`, `matches`, `is_empty`
- [ ] Transforming: `trim`, `trim_start`, `trim_end`, `strip_prefix`, `strip_suffix`, `to_uppercase`, `to_lowercase`, `replace`, `repeat`
- [ ] Splitting and joining: `split`, `splitn`, `rsplit`, `split_once`, `split_at`, `join`, `concat`
- [ ] Parsing: `.parse::<i32>()`, `parse` errors; converting numbers to strings
- [ ] Comparing strings; case-insensitive comparison
- [ ] Raw strings `r#"..."#`, byte strings `b"..."`, escape sequences
- [ ] Array and `Vec` slices `&[T]` and `&mut [T]`; range slicing `&v[1..4]`
- [ ] Slice methods: `len`, `first`, `last`, `get`, `split_at`, `chunks`, `windows`, `iter`, `contains`, `concat`, `join`, `sort`, `sort_by`, `sort_by_key`, `binary_search`, `reverse`, `swap`, `copy_from_slice`
- [ ] Other string types: `OsString`/`OsStr`, `Path`/`PathBuf`, `CString`/`CStr`, `Cow<str>`
- [ ] Unicode: `char` methods, `char::from_u32`, the `unicode-segmentation` crate

### §13 Structs

- [ ] Defining and instantiating structs; field init shorthand
- [ ] Struct update syntax `..other`
- [ ] Tuple structs and the newtype pattern
- [ ] Unit-like structs
- [ ] Mutability of whole structs, not per field
- [ ] `impl` blocks: associated functions (`new`) and methods (`&self`, `&mut self`, `self`)
- [ ] `Self` and `self` meanings
- [ ] Multiple `impl` blocks
- [ ] Associated constants
- [ ] Visibility: `pub` on structs and fields
- [ ] Deriving traits: `Debug`, `Clone`, `Copy`, `PartialEq`, `Eq`, `PartialOrd`, `Ord`, `Hash`, `Default`
- [ ] `Default` and `..Default::default()`
- [ ] Builder pattern
- [ ] Struct memory layout and `#[repr(C)]`, `#[repr(transparent)]` *(advanced)*
- [ ] Method chaining

### §14 Enums and `Option`

- [ ] Defining enums; unit, tuple and struct variants
- [ ] Enums with data; each variant can hold different data
- [ ] Methods on enums with `impl`
- [ ] C-like enums and explicit discriminants; `as i32` casts
- [ ] `Option<T>`: `Some` and `None`; why Rust has no null
- [ ] `Option` methods: `is_some`, `is_none`, `unwrap`, `expect`, `unwrap_or`, `unwrap_or_else`, `unwrap_or_default`, `map`, `and_then`, `or`, `or_else`, `filter`, `ok_or`, `take`, `replace`, `as_ref`, `as_mut`, `zip`, `copied`, `cloned`
- [ ] Why `unwrap` is risky and when it is acceptable
- [ ] `Result<T, E>` (see §17)
- [ ] Recursive enums with `Box` (linked list, expression tree)
- [ ] Modelling state machines with enums; making illegal states unrepresentable
- [ ] `#[non_exhaustive]`
- [ ] Enum size and niche optimization *(advanced)*

### §15 Pattern matching

- [ ] `match` expressions; arms; exhaustiveness checking
- [ ] Matching literals, ranges (`1..=5`), multiple patterns with `|`
- [ ] Binding with `@`
- [ ] Match guards `if`
- [ ] Destructuring tuples, arrays, slices, structs and enums
- [ ] Slice patterns: `[first, .., last]`, `[head, rest @ ..]`
- [ ] Ignoring values with `_` and `..`
- [ ] Matching references, `ref`, `ref mut`, and binding modes
- [ ] Matching on `Option` and `Result`
- [ ] Nested patterns
- [ ] Refutable vs irrefutable patterns
- [ ] `if let`, `while let`, `let else`, `matches!` macro
- [ ] Patterns in function parameters and `for` loops
- [ ] Constants and `const` in patterns

### §16 Collections

- [ ] `Vec<T>`: `new`, `with_capacity`, `vec!`, `push`, `pop`, `insert`, `remove`, `swap_remove`, `truncate`, `clear`, `extend`, `append`, `drain`, `retain`, `dedup`, `split_off`, `len`, `capacity`, `reserve`, `shrink_to_fit`
- [ ] Accessing `Vec`: indexing (panics) vs `.get()` (returns `Option`)
- [ ] Iterating and mutating a `Vec` safely
- [ ] Sorting: `sort`, `sort_unstable`, `sort_by`, `sort_by_key`, `sort_by_cached_key`; sorting floats with `partial_cmp` or `total_cmp`
- [ ] `VecDeque<T>`: double-ended queue
- [ ] `LinkedList<T>` and why it is rarely used
- [ ] `HashMap<K, V>`: `insert`, `get`, `get_mut`, `remove`, `contains_key`, `entry` API (`or_insert`, `or_insert_with`, `and_modify`, `or_default`), iteration, `retain`
- [ ] Key requirements: `Eq + Hash`; hashing and SipHash; custom hashers (`FxHash`, `ahash`)
- [ ] `BTreeMap<K, V>`: sorted keys, `range` queries
- [ ] `HashSet<T>` and `BTreeSet<T>`: union, intersection, difference, symmetric difference, subset tests
- [ ] `BinaryHeap<T>`: max-heap; `Reverse` for min-heap; priority queues
- [ ] Choosing a collection and its Big-O costs
- [ ] Collecting iterators into collections; `FromIterator`, `Extend`
- [ ] Ownership inside collections; storing references vs owned values
- [ ] `Vec<Vec<T>>` for 2D grids; flat vector with index math
- [ ] Third-party collections: `indexmap`, `smallvec`, `arrayvec`, `slotmap` *(advanced)*

### §17 Error handling

- [ ] Recoverable vs unrecoverable errors
- [ ] `panic!`; backtraces with `RUST_BACKTRACE=1`; panic = unwind vs abort; `catch_unwind` *(advanced)*
- [ ] `Result<T, E>`: `Ok` and `Err`
- [ ] `Result` methods: `is_ok`, `is_err`, `unwrap`, `expect`, `unwrap_or`, `unwrap_or_else`, `map`, `map_err`, `and_then`, `or_else`, `ok`, `err`, `?`
- [ ] The `?` operator: propagating errors; how it uses `From`
- [ ] `?` with `Option`
- [ ] Handling errors with `match`, `if let`, combinators
- [ ] `main` returning `Result<(), Box<dyn Error>>`
- [ ] The `std::error::Error` trait; `Display`; `source()`
- [ ] Defining your own error types: enums for error kinds; implementing `From` for conversion
- [ ] `Box<dyn Error>`
- [ ] Error crates: `thiserror` (libraries), `anyhow` (applications), `eyre`, `miette`
- [ ] Adding context to errors (`anyhow::Context`)
- [ ] Collecting `Result`s: `collect::<Result<Vec<_>, _>>()`
- [ ] Exit codes with `std::process::exit` and `ExitCode`
- [ ] When to panic vs return an error; `assert!` and `debug_assert!`
- [ ] Input validation and the parse-don’t-validate idea
- [ ] `Try` trait and `try` blocks *(advanced)*

### §18 Modules, crates and packages

- [ ] Packages, crates (binary and library) and modules: how they differ
- [ ] Crate root: `main.rs` and `lib.rs`
- [ ] Defining modules with `mod`; inline modules vs separate files (`foo.rs`, `foo/mod.rs`)
- [ ] Paths: absolute `crate::`, relative, `self::`, `super::`
- [ ] Privacy: everything is private by default; `pub`, `pub(crate)`, `pub(super)`, `pub(in path)`
- [ ] `use` declarations; `as` renaming; nested imports `use a::{b, c}`; glob imports `*` and why to avoid them
- [ ] Re-exporting with `pub use`; designing a public API
- [ ] The `extern crate` keyword (legacy) and the 2018+ path rules
- [ ] Using external crates; `Cargo.toml` dependencies
- [ ] Features: optional dependencies, default features, `cfg(feature = ...)`
- [ ] Conditional compilation: `#[cfg(test)]`, `#[cfg(target_os = ...)]`, `cfg!`
- [ ] Workspaces: multiple crates in one repo, shared `Cargo.lock` and `target`
- [ ] Path, git and registry dependencies; `[patch]` and `[replace]` *(advanced)*
- [ ] Library vs binary crates in one package
- [ ] Build scripts `build.rs` *(advanced)*
- [ ] Naming and API guidelines for public crates

### §19 Generics

- [ ] Why generics: code reuse without runtime cost
- [ ] Generic functions `fn largest<T>(list: &[T]) -> T`
- [ ] Generic structs, enums and methods
- [ ] Trait bounds: `T: Display`, multiple bounds `+`
- [ ] `where` clauses
- [ ] `impl Trait` in argument and return position
- [ ] Monomorphization: how generics are compiled; code size vs speed
- [ ] Generic `impl` blocks and conditional method implementations
- [ ] Default type parameters
- [ ] Const generics: `[T; N]` with `const N: usize`
- [ ] Phantom types and `PhantomData`
- [ ] Turbofish syntax `::<T>`
- [ ] Blanket implementations
- [ ] Higher-ranked trait bounds `for<'a>` *(advanced)*
- [ ] Generic associated types (GATs) *(advanced)*

### §20 Traits

- [ ] Defining traits; implementing traits for types
- [ ] Default method implementations
- [ ] The orphan rule and coherence
- [ ] Traits as parameters and return types (`impl Trait`)
- [ ] Trait objects `dyn Trait`: dynamic dispatch, vtables; `Box<dyn Trait>`, `&dyn Trait`
- [ ] Static vs dynamic dispatch trade-offs
- [ ] Object safety (dyn compatibility)
- [ ] Supertraits
- [ ] Associated types vs generic parameters
- [ ] Associated constants and associated functions in traits
- [ ] Core traits and how to implement them: `Debug`, `Display`, `Clone`, `Copy`, `PartialEq`, `Eq`, `PartialOrd`, `Ord`, `Hash`, `Default`, `Drop`
- [ ] Conversion traits: `From`, `Into`, `TryFrom`, `TryInto`, `AsRef`, `AsMut`, `FromStr`, `ToString`, `Borrow`, `ToOwned`
- [ ] Operator traits in `std::ops`: `Add`, `Sub`, `Mul`, `Div`, `Rem`, `Neg`, `Not`, `AddAssign`, `Index`, `IndexMut`, `Deref`, `DerefMut`
- [ ] `Iterator` and `IntoIterator` (see §23)
- [ ] Marker traits: `Send`, `Sync`, `Sized`, `Unpin`
- [ ] `?Sized` bounds
- [ ] Extension traits
- [ ] Trait aliases and sealed traits *(advanced)*
- [ ] `impl Trait for Vec<MyType>` and the newtype workaround
- [ ] Specialization and auto traits *(advanced)*

### §21 Lifetimes

- [ ] What a lifetime is: how long a reference is valid
- [ ] Lifetime annotations `'a` in functions
- [ ] Lifetime elision rules: when you can omit annotations
- [ ] Lifetimes in structs that hold references
- [ ] Lifetimes in `impl` blocks and methods
- [ ] The `'static` lifetime and common misunderstandings
- [ ] Multiple lifetime parameters
- [ ] Lifetime bounds: `T: 'a`, `'a: 'b`
- [ ] Returning references vs owned values
- [ ] Lifetimes with traits and trait objects (`Box<dyn Trait + 'a>`)
- [ ] Anonymous lifetime `'_`
- [ ] Higher-ranked trait bounds and closures *(advanced)*
- [ ] Variance: covariance, contravariance, invariance *(advanced)*
- [ ] Self-referential structs and why they are hard
- [ ] Typical lifetime errors: E0106, E0597, E0515, E0499

### §22 Closures

- [ ] Closure syntax `|x| x + 1`; type inference for closures
- [ ] Capturing the environment: by reference, by mutable reference, by move
- [ ] The `move` keyword; moving closures into threads
- [ ] The three closure traits: `Fn`, `FnMut`, `FnOnce`
- [ ] Closures as parameters (`impl Fn`, generics) and as return values (`Box<dyn Fn>`, `impl Fn`)
- [ ] Function pointers vs closures; passing function names
- [ ] Storing closures in structs
- [ ] Closure capture rules in edition 2021 (disjoint capture)
- [ ] Callbacks and the strategy pattern
- [ ] Async closures *(advanced)*

### §23 Iterators

- [ ] The `Iterator` trait: `next()` and `Option<Self::Item>`
- [ ] Iterators are lazy
- [ ] `iter()`, `iter_mut()`, `into_iter()` and what each yields
- [ ] Consuming adapters: `sum`, `product`, `count`, `min`, `max`, `min_by_key`, `max_by`, `fold`, `reduce`, `collect`, `last`, `nth`, `position`, `any`, `all`, `find`, `find_map`, `for_each`
- [ ] Iterator adapters: `map`, `filter`, `filter_map`, `flat_map`, `flatten`, `enumerate`, `zip`, `unzip`, `chain`, `take`, `skip`, `take_while`, `skip_while`, `step_by`, `rev`, `peekable`, `scan`, `inspect`, `cloned`, `copied`, `cycle`, `windows`, `chunks`
- [ ] `collect` into `Vec`, `String`, `HashMap`, `HashSet`, `Result<Vec<_>, _>`
- [ ] Writing your own iterator by implementing `Iterator`
- [ ] `IntoIterator` for your own types
- [ ] `DoubleEndedIterator`, `ExactSizeIterator`, `FusedIterator`
- [ ] Zero-cost iterators vs hand-written loops
- [ ] `std::iter`: `once`, `repeat`, `repeat_with`, `from_fn`, `successors`, `empty`
- [ ] The `itertools` crate
- [ ] Parallel iterators with `rayon` (see §28)
- [ ] Streams for async (see §29)

### §24 Smart pointers and interior mutability

- [ ] What a smart pointer is; the `Deref` and `Drop` traits
- [ ] `Box<T>`: heap allocation, recursive types, trait objects
- [ ] Deref coercion
- [ ] `Rc<T>`: reference counting; `Rc::clone`; `strong_count`
- [ ] `Weak<T>` and avoiding reference cycles
- [ ] `Arc<T>`: atomic reference counting for threads
- [ ] `Cell<T>` and `RefCell<T>`: interior mutability; runtime borrow checking and `BorrowMutError` panics
- [ ] `Rc<RefCell<T>>` pattern and its costs
- [ ] `Mutex<T>`, `RwLock<T>` (see §28)
- [ ] `OnceCell`, `OnceLock`, `LazyLock`, `lazy_static`/`once_cell` for global state
- [ ] `Cow<'a, T>`: clone on write
- [ ] Building data structures: linked list, binary tree, graph (with indices or `Rc`)
- [ ] `Box<[T]>`, `Box<str>`, `Rc<str>`
- [ ] `Pin<P>` (see §29)
- [ ] Arena allocation and index-based designs *(advanced)*

### §25 Testing and documentation

- [ ] Unit tests: `#[test]`, `#[cfg(test)]` modules, `cargo test`
- [ ] Assertions: `assert!`, `assert_eq!`, `assert_ne!`, custom messages
- [ ] Testing panics: `#[should_panic]`, `expected = ...`
- [ ] Tests returning `Result`
- [ ] Running tests: filtering by name, `--nocapture`, `--test-threads`, `#[ignore]`
- [ ] Integration tests in `tests/`
- [ ] Documentation tests (doctests) in `///` comments
- [ ] Test organization, helpers and fixtures
- [ ] Mocking with traits; the `mockall` crate
- [ ] Property-based testing: `proptest`, `quickcheck`
- [ ] Fuzzing: `cargo-fuzz`
- [ ] Snapshot testing: `insta`
- [ ] Benchmarks: `criterion`, built-in `#[bench]` (nightly)
- [ ] Code coverage: `cargo-llvm-cov`, `tarpaulin`
- [ ] Test-driven development in Rust
- [ ] Writing docs: `cargo doc`, Markdown in doc comments, `# Examples`, `# Errors`, `# Panics`, `# Safety` sections, intra-doc links
- [ ] `#![deny(missing_docs)]`

### §26 Standard library tour

- [ ] `std::collections` (see §16)
- [ ] `std::fmt`: `Display`, `Debug`, `Formatter`, `write!`, padding and alignment helpers
- [ ] `std::cmp`: `Ordering`, `min`, `max`, `Reverse`, `PartialOrd` derive order
- [ ] `std::mem`: `size_of`, `align_of`, `swap`, `replace`, `take`, `drop`, `forget`
- [ ] `std::ops`: operators, `Range`, `Deref`, `Fn` traits
- [ ] `std::convert`: `From`, `Into`, `AsRef`, `TryFrom`
- [ ] `std::str` and `std::string`; `std::char`
- [ ] `std::time`: `Duration`, `Instant`, `SystemTime`, `UNIX_EPOCH`
- [ ] `std::env`: arguments, environment variables, current directory
- [ ] `std::process`: `Command`, `exit`, `Child`, `Stdio`, `ExitCode`
- [ ] `std::thread` and `std::sync` (see §28)
- [ ] `std::io`, `std::fs`, `std::path`, `std::net` (see §27)
- [ ] `std::hash`: `Hash`, `Hasher`, `BuildHasher`
- [ ] `std::any`: `Any`, `TypeId`, downcasting
- [ ] `std::borrow`: `Cow`, `Borrow`
- [ ] `std::num`: `Wrapping`, `NonZero`, `ParseIntError`
- [ ] `std::cell`, `std::rc`, `std::sync::Arc`
- [ ] `std::panic`, `std::backtrace`
- [ ] `std::primitive` modules and constants
- [ ] `std::ptr`, `std::slice`, `std::alloc` *(advanced)*
- [ ] The `core` and `alloc` crates; `std` vs `no_std`
- [ ] Dates and times with `chrono` or `time`; random numbers with `rand`; regular expressions with `regex`

### §27 I/O, files and command-line programs

- [ ] Standard input: `io::stdin().read_line`, `lines()`, `read_to_string`
- [ ] Standard output and error; `io::stdout().flush()`; `write!`/`writeln!`
- [ ] The `Read`, `Write`, `BufRead`, `Seek` traits
- [ ] `BufReader` and `BufWriter` for performance
- [ ] Files: `File::open`, `File::create`, `OpenOptions`, `fs::read_to_string`, `fs::write`, `fs::copy`, `fs::rename`, `fs::remove_file`
- [ ] Directories: `fs::read_dir`, `create_dir_all`, `remove_dir_all`; walking trees with `walkdir`
- [ ] Paths: `Path`, `PathBuf`, `join`, `extension`, `file_name`, `parent`, `exists`, `canonicalize`
- [ ] File metadata and permissions
- [ ] Reading binary data; byte order with `u32::from_le_bytes` and friends; the `byteorder` crate
- [ ] Command-line arguments: `std::env::args`
- [ ] Argument parsing with `clap` (derive API), subcommands, flags, validation, help text
- [ ] Environment variables and `.env` files (`dotenvy`)
- [ ] Config files with `serde` (JSON, TOML, YAML)
- [ ] Running other programs with `std::process::Command`
- [ ] Pretty terminal output: `colored`, `owo-colors`, `indicatif` (progress bars), `comfy-table`, `crossterm`, `ratatui` (text UIs)
- [ ] Interactive prompts: `dialoguer`, `inquire`
- [ ] Handling Ctrl-C and signals: `ctrlc`, `signal-hook`
- [ ] Exit codes and the Unix philosophy for CLI tools
- [ ] Cross-platform paths, line endings and Windows differences
- [ ] Network basics in the standard library: `TcpListener`, `TcpStream`, `UdpSocket`

### §28 Concurrency and parallelism

- [ ] Concurrency vs parallelism; CPU-bound vs I/O-bound work
- [ ] Rust’s promise: fearless concurrency; data races are compile errors
- [ ] `std::thread::spawn`, `JoinHandle`, `join`, return values from threads
- [ ] `move` closures and thread ownership
- [ ] Scoped threads: `std::thread::scope`
- [ ] Thread builder, names, stack size; `thread::sleep`, `yield_now`, `park`
- [ ] Message passing: `std::sync::mpsc` channels; `Sender`, `Receiver`, `sync_channel`, multiple producers
- [ ] Better channels: `crossbeam-channel`, `flume`
- [ ] Shared state: `Mutex<T>`, `MutexGuard`, lock poisoning
- [ ] `Arc<Mutex<T>>` pattern
- [ ] `RwLock<T>`; `Condvar`; `Barrier`; `Once`
- [ ] Atomics: `AtomicBool`, `AtomicUsize`, `AtomicPtr`; memory orderings (`Relaxed`, `Acquire`, `Release`, `AcqRel`, `SeqCst`) *(advanced)*
- [ ] `Send` and `Sync` marker traits: what they mean and why
- [ ] Deadlocks, race conditions at the logic level, priority inversion, lock ordering
- [ ] Lock-free data structures and the ABA problem *(advanced)*
- [ ] Data parallelism with `rayon`: `par_iter`, `par_sort`, thread pools
- [ ] Thread pools; work stealing; designing a thread-pool server
- [ ] Thread-local storage: `thread_local!`
- [ ] `parking_lot` locks; `dashmap`
- [ ] Choosing between threads, processes and async
- [ ] Detecting concurrency bugs: ThreadSanitizer, `loom` *(advanced)*

### §29 Asynchronous programming

- [ ] Async vs threads: when to use each
- [ ] `async fn`, `.await`; futures are lazy
- [ ] The `Future` trait; `Poll`, `Context`, `Waker` *(advanced)*
- [ ] Executors and runtimes: Tokio, async-std, smol; choosing a runtime
- [ ] `#[tokio::main]`; multi-thread vs current-thread runtime
- [ ] Spawning tasks: `tokio::spawn`; `JoinHandle`; `JoinSet`
- [ ] Concurrency primitives: `join!`, `select!`, `try_join!`
- [ ] Async I/O: `tokio::fs`, `TcpListener`, `TcpStream`, `AsyncRead`/`AsyncWrite`
- [ ] Timers: `sleep`, `timeout`, `interval`
- [ ] Channels: `mpsc`, `oneshot`, `broadcast`, `watch`
- [ ] Async synchronization: `tokio::sync::Mutex`, `RwLock`, `Semaphore`, `Notify`
- [ ] Streams: `Stream` trait, `StreamExt`, `tokio-stream`, `futures` crate
- [ ] Cancellation: dropping futures; cancellation safety
- [ ] Blocking inside async: `spawn_blocking`; why blocking the executor is bad
- [ ] `Pin` and `Unpin`: why futures are pinned
- [ ] Async traits and `async fn` in traits; boxed futures
- [ ] Async closures and async iterators *(advanced)*
- [ ] Error handling in async code
- [ ] Graceful shutdown
- [ ] Writing your own simple executor *(advanced)*
- [ ] Debugging async: `tracing`, `tokio-console`
- [ ] HTTP clients and servers in async: `reqwest`, `hyper`, `axum` (see §36)

### §30 Unsafe Rust and FFI

- [ ] What `unsafe` does and does not turn off
- [ ] The five unsafe superpowers: dereference raw pointers, call unsafe functions, access mutable statics, implement unsafe traits, access union fields
- [ ] Raw pointers `*const T` and `*mut T`; pointer arithmetic; `NonNull<T>`
- [ ] Unsafe functions and unsafe blocks; `unsafe fn` and `unsafe impl`
- [ ] Writing safe abstractions over unsafe code; documenting `# Safety`
- [ ] Undefined behaviour (UB): aliasing, uninitialized memory, invalid values, data races
- [ ] `MaybeUninit`, `ManuallyDrop`, `transmute` and why to avoid it
- [ ] `std::ptr`: `read`, `write`, `copy`, `swap`
- [ ] Manual memory: `std::alloc`, custom allocators, `GlobalAlloc`
- [ ] Implementing `Vec`-like or linked-list data structures (Rustonomicon exercise)
- [ ] Unions
- [ ] FFI: calling C from Rust with `extern "C"`; `#[link]`; `CString`, `CStr`; `libc` crate
- [ ] `#[repr(C)]` layouts; ABI; calling conventions
- [ ] Exposing Rust to C: `#[no_mangle]`, `cdylib`, `staticlib`
- [ ] `bindgen` and `cbindgen`
- [ ] Python bindings with `PyO3` and `maturin`; Node bindings with `napi-rs`; other languages
- [ ] Miri: detecting UB in tests
- [ ] Sanitizers: AddressSanitizer, MemorySanitizer
- [ ] The Rustonomicon

### §31 Macros

- [ ] Why macros: syntax extension at compile time
- [ ] Declarative macros with `macro_rules!`: patterns, fragment specifiers (`expr`, `ident`, `ty`, `tt`, `pat`, `stmt`, `block`, `item`, `literal`, `path`, `lifetime`, `vis`)
- [ ] Repetitions `$(...)*`, `$(...),+`; separators
- [ ] Hygiene; macro scoping; `#[macro_export]`; `$crate`
- [ ] Recursive macros and tt-munchers *(advanced)*
- [ ] Debugging macros: `cargo expand`, `trace_macros!`
- [ ] Procedural macros: function-like, derive and attribute macros
- [ ] `proc-macro` crates; `TokenStream`; `syn`, `quote`, `proc-macro2`
- [ ] Writing a custom `#[derive]` macro
- [ ] Attribute macros (like `#[tokio::main]`)
- [ ] Compile-error reporting from macros; spans
- [ ] Built-in macros: `include_str!`, `include_bytes!`, `env!`, `concat!`, `stringify!`, `line!`, `file!`, `module_path!`, `cfg!`, `compile_error!`
- [ ] When not to use macros

### §32 Advanced types and traits

- [ ] Newtype pattern for type safety and trait implementation
- [ ] Type aliases vs newtypes
- [ ] Associated types vs generics in depth
- [ ] Fully qualified syntax: `<Type as Trait>::method`
- [ ] Dynamically sized types (DSTs); `str`, `[T]`, `dyn Trait`; `Sized` and `?Sized`
- [ ] Fat pointers
- [ ] The typestate pattern (compile-time state machines)
- [ ] Zero-sized types and `PhantomData`
- [ ] Const generics and const evaluation; `const` blocks
- [ ] Generic associated types (GATs)
- [ ] `impl Trait` in more positions; return-position `impl Trait` in traits
- [ ] Trait objects with generics; `dyn Any` and downcasting
- [ ] Object-safe vs non-object-safe traits; workarounds
- [ ] Higher-ranked trait bounds `for<'a>`
- [ ] Variance and subtyping
- [ ] Coherence, specialization and negative reasoning *(advanced)*
- [ ] The `Deref` and `DerefMut` rules; smart-pointer-like types
- [ ] `Borrow`, `AsRef`, `Into` API design choices
- [ ] Type-level programming and traits as type functions *(advanced)*
- [ ] Never type `!`, uninhabited types, `Infallible`
- [ ] Unstable features and nightly Rust *(advanced)*

### §33 Performance and memory

- [ ] Measure first: debug vs release builds, `--release` speed difference
- [ ] Profiling: `perf`, flamegraph (`cargo flamegraph`), `samply`, Instruments, VTune
- [ ] Benchmarking with `criterion` and `divan`
- [ ] Memory profiling: `heaptrack`, `dhat`, `valgrind`
- [ ] Stack vs heap allocation costs; avoiding allocations
- [ ] `Vec` capacity planning; `with_capacity`; reusing buffers
- [ ] Avoiding unnecessary `clone`; borrowing; `Cow`
- [ ] Struct layout, padding and alignment; field ordering; `#[repr]`
- [ ] `size_of`, `align_of` and niche optimization (`Option<Box<T>>` is pointer-sized)
- [ ] Data-oriented design; cache locality; array of structs vs struct of arrays
- [ ] Iterators vs loops and bounds-check elimination
- [ ] Inlining: `#[inline]`, `#[inline(always)]`, `#[cold]`
- [ ] Compiler flags: `opt-level`, LTO, `codegen-units = 1`, `target-cpu=native`, PGO
- [ ] SIMD: `std::simd` (nightly), `core::arch`, auto-vectorization, `wide`, `packed_simd`
- [ ] Faster hashing and collections (`FxHashMap`, `ahash`, `hashbrown`)
- [ ] String performance: `&str` over `String`, `SmallString`, interning
- [ ] Allocators: `jemalloc`, `mimalloc`, `bumpalo` (arena)
- [ ] Reducing compile times: `cargo check`, `sccache`, `mold`/`lld`, splitting crates, fewer generics
- [ ] Reducing binary size: `strip`, `opt-level = "z"`, `panic = "abort"`, `cargo-bloat`
- [ ] Assembly inspection: `cargo asm`, Compiler Explorer (godbolt)
- [ ] Cross-compilation and targets: `rustup target add`, `cross`

### §34 Tooling, quality and shipping

- [ ] `rustfmt` and `rustfmt.toml`; `cargo fmt --check`
- [ ] `clippy`: lint levels, `#[allow]`, `#![warn(clippy::pedantic)]`; fixing lints
- [ ] `rustc` lints and `cargo fix`
- [ ] `cargo check` vs `cargo build`; `cargo watch`/`bacon` for fast feedback
- [ ] `rust-analyzer`: inlay hints, go to definition, refactorings
- [ ] Debuggers: `rust-gdb`, `rust-lldb`, VS Code CodeLLDB; `dbg!`
- [ ] Logging: `log` facade with `env_logger`; `tracing` and `tracing-subscriber`, spans and events
- [ ] Error reporting and backtraces
- [ ] Security tooling: `cargo audit`, `cargo deny`, `cargo vet`, `cargo geiger`
- [ ] Dependency management: `cargo tree`, `cargo update`, `cargo outdated`, MSRV (minimum supported Rust version), `rust-version`
- [ ] Semantic versioning and `cargo semver-checks`
- [ ] Continuous integration with GitHub Actions: build, test, clippy, fmt, coverage, cross-platform matrix
- [ ] Git basics and pre-commit hooks
- [ ] Publishing to crates.io: metadata, licenses, `cargo publish`, yanking
- [ ] Releasing binaries: `cargo dist`, GitHub releases, `cargo install`, packaging for Homebrew, apt, winget
- [ ] Docker for Rust: multi-stage builds, `cargo-chef`, distroless/musl static binaries
- [ ] Open-source licenses: MIT, Apache-2.0, dual licensing
- [ ] Writing a good README, CHANGELOG, CONTRIBUTING

### §35 Essential crates (ecosystem)

- [ ] Serialization: `serde`, `serde_json`, `toml`, `serde_yaml`, `bincode`, `postcard`, `rmp-serde`
- [ ] CLI: `clap`, `argh`, `dialoguer`, `indicatif`, `ratatui`, `crossterm`
- [ ] Errors: `thiserror`, `anyhow`, `eyre`, `miette`
- [ ] Async: `tokio`, `futures`, `async-trait`, `async-std`, `smol`
- [ ] HTTP: `reqwest`, `hyper`, `axum`, `actix-web`, `rocket`, `warp`, `tower`, `tonic` (gRPC)
- [ ] Databases: `sqlx`, `diesel`, `sea-orm`, `rusqlite`, `redis`, `mongodb`
- [ ] Utilities: `rand`, `regex`, `chrono`, `time`, `uuid`, `itertools`, `once_cell`, `lazy_static`, `bytes`, `url`, `base64`, `hex`, `walkdir`, `tempfile`, `bitflags`, `smallvec`, `indexmap`
- [ ] Concurrency: `rayon`, `crossbeam`, `parking_lot`, `dashmap`
- [ ] Logging and tracing: `log`, `env_logger`, `tracing`, `opentelemetry`
- [ ] Testing: `proptest`, `mockall`, `insta`, `criterion`, `rstest`, `wiremock`
- [ ] Cryptography: `ring`, `rustls`, `sha2`, `aes-gcm`, `argon2`, `ed25519-dalek`, `RustCrypto` crates
- [ ] Parsing: `nom`, `pest`, `winnow`, `lalrpop`, `logos`
- [ ] Image and media: `image`, `imageproc`, `rodio`, `symphonia`
- [ ] Math and data: `ndarray`, `nalgebra`, `polars`, `num`, `rust_decimal`
- [ ] GUI: `egui`, `iced`, `slint`, `tauri`, `dioxus`, `gtk-rs`
- [ ] Choosing crates: checking downloads, maintenance, docs, licenses, `unsafe` use; `lib.rs`, `crates.io`, Blessed.rs

### §36 Specialization tracks

- [ ] Web backend: Axum or Actix Web, routing, extractors, middleware, state, `tower` layers; JSON APIs; authentication (JWT, sessions, OAuth); database access with `sqlx` or `diesel`; migrations; validation; error handling; OpenAPI; WebSockets; background jobs; deployment
- [ ] Web front-end in Rust and WebAssembly: `wasm-bindgen`, `wasm-pack`, `web-sys`, `js-sys`, Yew, Leptos, Dioxus, Trunk; WASI; running Wasm outside the browser (Wasmtime, Wasmer)
- [ ] Systems and OS: processes, signals, pipes, sockets, `nix`/`libc`, memory-mapped files, building shells and file tools, writing a toy OS kernel
- [ ] Embedded: `no_std`, `core`, `embedded-hal`, Embassy, RTIC, `probe-rs`, ARM Cortex-M, ESP32, RP2040 (Raspberry Pi Pico), interrupts, GPIO, I2C, SPI, UART
- [ ] Game development: Bevy (ECS), macroquad, `wgpu`, `winit`, `rapier` physics, game loops, assets, audio
- [ ] Networking and distributed systems: TCP/UDP, protocols, `tokio`, `tonic` gRPC, QUIC (`quinn`), message queues, consensus (Raft), `libp2p`
- [ ] Security and cryptography: memory safety advantages, secure coding, constant-time code, `rustls`, fuzzing, writing parsers safely
- [ ] Blockchain and smart contracts: Solana programs (Anchor), Substrate, CosmWasm, `ethers-rs`/`alloy`
- [ ] Data and scientific computing: `ndarray`, `polars`, `arrow`, DataFusion, `candle` or `burn` for machine learning, `PyO3` for Python extensions
- [ ] Databases and storage engines: writing a key-value store, B-trees, LSM-trees, write-ahead logs
- [ ] Compilers, interpreters and parsers: lexing, parsing, ASTs, bytecode VMs, `logos`, `chumsky`, `cranelift`, `inkwell` (LLVM)
- [ ] Developer tools and CLI: tools like ripgrep, fd, bat, exa, starship; terminal UIs
- [ ] Cloud and infrastructure: AWS SDK for Rust, serverless on AWS Lambda, Kubernetes operators (`kube-rs`), Firecracker
- [ ] Robotics and autonomous systems; automotive safety (Ferrocene)

### §37 Design patterns and idioms

- [ ] API Guidelines checklist (naming, traits, documentation, flexibility)
- [ ] Idioms: `Default`, `From`/`Into` for conversions, `AsRef` for flexible parameters, iterators over indices, `?` over `unwrap`, `Option` combinators, `match` exhaustiveness
- [ ] Builder pattern (consuming and non-consuming)
- [ ] Newtype pattern; typestate pattern; type-driven design
- [ ] RAII guards; scope guards; `Drop` for cleanup
- [ ] Strategy and command patterns with traits and closures
- [ ] Observer pattern and event handling with channels or callbacks
- [ ] Visitor pattern and traversing trees (enums + `match`)
- [ ] State machines with enums or typestates
- [ ] Dependency injection with traits and generics
- [ ] Entity-component-system (ECS) vs object-oriented design
- [ ] Composition over inheritance; no classical inheritance in Rust
- [ ] Interior mutability patterns; `Rc<RefCell<T>>` graphs and their alternatives (arenas, indices)
- [ ] Extension traits and sealed traits
- [ ] Anti-patterns: `clone` to appease the borrow checker, `unwrap` everywhere, `Rc<RefCell>` overuse, stringly typed APIs, premature `unsafe`, deref polymorphism, over-engineering with generics
- [ ] Code organization: crate layout, error types per crate, public vs internal APIs
- [ ] Architecture styles: layered, hexagonal, actor model (`actix`, `tokio` tasks), event-driven
- [ ] Rust for domain modelling: making invalid states unrepresentable

### §38 Rust internals, language evolution and community

- [ ] The compiler pipeline: lexing, parsing, macro expansion, name resolution, HIR, type checking, borrow checking (MIR), monomorphization, LLVM codegen, linking
- [ ] MIR, NLL and the Polonius borrow checker *(advanced)*
- [ ] Trait solving, type inference and coherence *(advanced)*
- [ ] Memory model, aliasing rules (Stacked Borrows, Tree Borrows) and Miri *(advanced)*
- [ ] Drop elaboration and drop flags
- [ ] Name mangling, symbols, linking, ELF/Mach-O/PE formats
- [ ] Runtime: no garbage collector, small runtime, panics and unwinding, `std` startup
- [ ] `std` vs `core` vs `alloc`; `no_std` environments
- [ ] Release channels and the six-week train release model; stable, beta, nightly; feature gates
- [ ] Editions in depth: 2015, 2018 (modules, `async`), 2021 (disjoint closure capture, `IntoIterator` for arrays), 2024 (`gen` keyword reserved, let chains, `unsafe extern`, RPIT capture rules); `cargo fix --edition`
- [ ] The RFC process; reading RFCs; Rust governance (teams, working groups, Rust Foundation)
- [ ] Platform support tiers
- [ ] Contributing to Rust: good first issues, the Rust compiler dev guide (rustc-dev-guide), `rust-lang/rust`
- [ ] Contributing to crates; reading popular crates’ code (`serde`, `tokio`, `ripgrep`)
- [ ] Community: users.rust-lang.org, Rust Discord, r/rust, This Week in Rust, RustConf, RustWeek, local meetups
- [ ] Rust in industry: Linux kernel, Android, Windows, Cloudflare, AWS, Discord, Dropbox, Meta, Microsoft, Google
- [ ] Learning other languages through Rust’s lens: C/C++ safety issues, Go concurrency, Haskell/OCaml type systems

## A–Z quick index

Look up any term here; the § number points to its section in the Complete topic index.

| Letter | Terms (§ section) |
| --- | --- |
| A | `Arc` §24 §28, arrays §6, associated types §20, async/await §29, atomics §28, attributes §3, `as` casting §5 |
| B | `Box` §24, borrow checker §11, borrowing §11, `BTreeMap` §16, build scripts §18, builder pattern §13 §37, `BufReader` §27 |
| C | Cargo §2, `Cell` §24, channels §28, `char` §5, clippy §34, `Clone` §10, closures §22, collections §16, concurrency §28, const generics §19, `Copy` §10, `Cow` §12 §24, crates §18 |
| D | `Default` §13, `derive` §13, `Deref` §24, `Display` §20, doc comments §3 §25, doctests §25, `Drop` §10, `dyn Trait` §20 |
| E | editions §1 §38, entry API §16, enums §14, `Err` §17, error handling §17 |
| F | features §18, FFI §30, `Fn`/`FnMut`/`FnOnce` §22, `for` loop §8, `format!` §3, functions §9, futures §29 |
| G | GATs §19 §32, generics §19, glob imports §18 |
| H | `Hash` §20, `HashMap` §16, `HashSet` §16, heap §10 |
| I | `if let` §8 §15, `impl Trait` §19, integer overflow §5, interior mutability §24, `Into` §20, I/O §27, iterators §23 |
| J | `JoinHandle` §28 |
| K | keywords §3 |
| L | lifetimes §21, `let else` §8 §15, lints §34, `LinkedList` §16, `loop` §8 |
| M | macros §31, `match` §15, memory layout §33, MIR §38, modules §18, move semantics §10, `mut` §4, `Mutex` §28 |
| N | newtype §13 §32, NLL §11, `no_std` §26 §36 |
| O | operators §7, `Option` §14, `Ord` §20, orphan rule §20, ownership §10 |
| P | panic §17, patterns §15, `Pin` §29, prelude §3, procedural macros §31, profiling §33, `proptest` §25 |
| Q | `?` operator §17 |
| R | raw pointers §30, `rayon` §28, `Rc` §24, `RefCell` §24, references §11, `Result` §17, `RwLock` §28, `rustup` §1 |
| S | `serde` §35, `Send` §28, shadowing §4, slices §12, smart pointers §24, `String` §12, structs §13, `Sync` §28 |
| T | `thiserror` §17, threads §28, `tokio` §29, trait objects §20, traits §20, tuples §6, testing §25, type inference §4 |
| U | undefined behaviour §30, unit type §5, `unsafe` §30, `unwrap` §14 |
| V | variables §4, variance §21, `Vec` §16, `VecDeque` §16 |
| W | WebAssembly §36, `where` clauses §19, `while let` §8, workspaces §2 §18 |
| X | (no common terms) |
| Y | `yield` (reserved keyword) §3 |
| Z | zero-cost abstractions §1, zero-sized types §32 |

## Projects and resources

Build at least three projects per level; the last one at each level should take a week or more.

| Level | Project ideas |
| --- | --- |
| Beginner | Guessing game, temperature converter, FizzBuzz, Fibonacci, command-line to-do list, word counter, tic-tac-toe, simple bank account, text adventure |
| Intermediate | `grep` clone, JSON parser, Markdown-to-HTML converter, inventory system with traits, key-value store saved to disk, CLI tool with `clap` and `serde`, multi-threaded TCP chat server, URL shortener API |
| Advanced | Async chat server with Tokio, HTTP server from scratch, multi-threaded web crawler, Redis clone, interpreter or bytecode VM, ray tracer, Bevy game, procedural-macro library, embedded sensor project, mini database storage engine, a tiny OS kernel |
| Capstone | One deployed, tested, documented project in your chosen track |

Resources:

- Official and free: [The Rust Programming Language (the Book)](https://doc.rust-lang.org/book/), [Rust by Example](https://doc.rust-lang.org/rust-by-example/), [Rustlings](https://github.com/rust-lang/rustlings), [Standard library docs](https://doc.rust-lang.org/std/), [The Cargo Book](https://doc.rust-lang.org/cargo/), [The Rust Reference](https://doc.rust-lang.org/reference/), [Rustonomicon](https://doc.rust-lang.org/nomicon/), [Rust API Guidelines](https://rust-lang.github.io/api-guidelines/), [Asynchronous Programming in Rust](https://rust-lang.github.io/async-book/), [Embedded Rust Book](https://docs.rust-embedded.org/book/), [Comprehensive Rust (Google)](https://google.github.io/comprehensive-rust/)
- Tools: [Rust Playground](https://play.rust-lang.org/), [docs.rs](https://docs.rs/), [crates.io](https://crates.io/), [lib.rs](https://lib.rs/), Compiler Explorer (godbolt.org)
- Books: *Programming Rust* (Blandy, Orendorff, Tindall), *Rust for Rustaceans* (Jon Gjengset), *Rust in Action* (Tim McNamara), *Zero To Production in Rust* (Luca Palmieri), *Rust Atomics and Locks* (Mara Bos, free online), *Command-Line Rust* (Ken Youens-Clark), *Learn Rust With Entirely Too Many Linked Lists* (free online)
- Practice: Rustlings, Exercism Rust track, Advent of Code, LeetCode and Codewars in Rust, Project Euler
- Videos and community: Jon Gjengset’s YouTube streams, users.rust-lang.org, the Rust Discord, r/rust, This Week in Rust newsletter

Rust-specific learning tips:

- Expect to be slow for the first few weeks; almost everyone is. Ownership is a new idea, not a sign that you are bad at coding.
- Prefer owned values (`String`, `Vec`) and `.clone()` while learning, then tighten to references once the code works.
- Use `cargo check` constantly; it is much faster than a full build.
- Run `cargo clippy` regularly. Its suggestions teach idiomatic Rust.
- Learn one new topic per week and write one small program with it before moving on.
