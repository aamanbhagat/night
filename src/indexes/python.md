# Python Mastery: Zero to Advanced Roadmap & Complete Topic Index

10 Dec 2026 · @Aman

## How to use this roadmap

You can go from zero to advanced Python in about 9–12 months at 1–2 hours a day. The path has 8 phases: phases 0–3 make you a solid Python programmer, phases 4–6 make you an advanced one, and phase 7 is your specialization.

- **Roadmap** (next section) tells you what to learn in which order, how long it takes, and the project that proves you finished each phase.
- **Complete topic index** lists every Python topic, small ones included, grouped by area and numbered so you can tick them off.
- **A–Z quick index** is an alphabetical lookup of terms, each pointing to its index section.

Study method that works:

1. Read or watch one topic, then type every example yourself. Never copy-paste.
2. Write 3–5 tiny programs that use the topic in a new way.
3. Explain it out loud in 2 sentences. If you can't, re-learn it.
4. Every 2 weeks, build something small that mixes everything so far.
5. Read real code: the standard library source and popular projects on GitHub.
6. Practice problems daily on sites like Exercism, HackerRank or LeetCode (easy level first).

Topics marked *(advanced)* in the index can be skipped on a first pass and revisited later.

## Roadmap

Each phase ends with a project and a checkpoint. Move on only when you can pass the checkpoint without looking things up. Section numbers (§1, §2 …) point to the Complete topic index below.

![Diagram: Eight phases take you from zero to a specialization in about 48 weeks (Python roadmap · 8 phases in 2 stages)](images/chart-d8f6cbdd1289ddfb.png)

+ Core Python: phases 0 to 3, about 15 weeks
  + Phase 0 · Setup · Week 1 · Install, REPL, IDE
  + Phase 1 · Fundamentals · Weeks 2 to 6 · Types, strings, loops
  + Phase 2 · Data and functions · Weeks 7 to 10 · Lists, dicts, scope
  + Phase 3 · Files, errors, OOP · Weeks 11 to 15 · Modules, classes
+ Advanced Python: phases 4 to 7, about 33 weeks
  + Phase 4 · Pythonic Python · Weeks 16 to 20 · Generators, decorators
  + Phase 5 · Pro tooling · Weeks 21 to 24 · venv, Git, pytest
  + Phase 6 · Advanced Python · Weeks 25 to 34 · Internals, async
  + Phase 7 (highlighted) · Specialization · Weeks 35 to 48 · Web, data, AI, more
+ Phase 0 → Phase 1
+ Phase 1 → Phase 2
+ Phase 2 → Phase 3
+ Phase 3 → Phase 4
+ Phase 4 → Phase 5
+ Phase 5 → Phase 6
+ Phase 6 → Phase 7

Phases 0–3 build core Python in about 15 weeks; phases 4–7 take you to advanced work and a specialization.

### Phase 0 — Setup (week 1)

- Learn: what Python is, installing Python 3, using the terminal, running scripts, the REPL, picking an editor (VS Code or PyCharm). Index §1.
- Project: a script that prints your name, age next year and today's date.
- Checkpoint: you can create, save and run a `.py` file from the terminal.

### Phase 1 — Fundamentals (weeks 2–6)

- Learn: syntax, variables, data types, operators, strings, input and output, conditionals, loops. Index §2–§6.
- Project: number-guessing game, simple calculator, multiplication-table generator, password-strength checker.
- Checkpoint: FizzBuzz, reverse a string, count vowels, find primes up to N, all from memory.

### Phase 2 — Data structures and functions (weeks 7–10)

- Learn: lists, tuples, sets, dictionaries, comprehensions, functions, arguments, scope, lambda, recursion. Index §7–§9.
- Project: to-do list in the terminal, contact book, word-frequency counter, quiz game.
- Checkpoint: you can choose the right data structure for a problem and explain why.

### Phase 3 — Modules, files, errors and OOP (weeks 11–15)

- Learn: modules and packages, file handling, exceptions, classes and objects, inheritance, dunder methods, dataclasses. Index §10–§14.
- Project: bank-account system with classes, library management system, expense tracker saving to CSV/JSON.
- Checkpoint: you can model a real-world problem as classes and persist the data to a file.

### Phase 4 — Intermediate, Pythonic Python (weeks 16–20)

- Learn: iterators, generators, decorators, context managers, functional tools, type hints, the key standard-library modules, regular expressions, dates and times. Index §15–§21.
- Project: log-file analyzer, file organizer that sorts a folder by type, a timing/retry decorator library.
- Checkpoint: you can write a generator, a decorator with arguments and a context manager from scratch.

### Phase 5 — Professional tooling (weeks 21–24)

- Learn: virtual environments, pip and dependency tools, Git, code style and linters, testing with pytest, debugging, logging, packaging and publishing, CLI apps. Index §22–§27.
- Project: a CLI tool with tests, a `pyproject.toml`, logging and a README, published to TestPyPI.
- Checkpoint: anyone can clone your repo, install it and run its tests with two commands.

### Phase 6 — Advanced Python (weeks 25–34)

- Learn: advanced OOP (descriptors, metaclasses, slots, ABCs, protocols), memory and internals, concurrency (threads, processes, asyncio), performance and profiling, advanced typing, design patterns, networking, databases, security. Index §28–§37.
- Project: async web scraper, multi-client chat server with sockets, a mini ORM built with descriptors and metaclasses, a plugin system.
- Checkpoint: you can explain the GIL, the import system, the MRO and how `async`/`await` schedules work.

### Phase 7 — Specialization (weeks 35–48 and beyond)

Pick one track first; add a second later. Index §38–§45.

- Web backend: Flask or FastAPI → Django, REST APIs, auth, deployment.
- Data analysis: NumPy, pandas, Matplotlib/Seaborn, Jupyter, SQL.
- Machine learning and AI: scikit-learn, PyTorch, LLM APIs, model deployment.
- Automation and scripting: web scraping, Selenium/Playwright, Excel/PDF automation, scheduling.
- DevOps and cloud: Docker, CI/CD, cloud SDKs, infrastructure scripts.
- Others: GUI apps, game development, cybersecurity, scientific computing, embedded (MicroPython).
- Capstone: one large, deployed project in your track that you can show in an interview.

## Complete topic index

This index covers 46 areas of Python, from installing it to internals and specializations, with every small topic listed. Tick each box once you can use the topic without help.

### §1 Getting started

- [ ] What Python is: interpreted, dynamically typed, strongly typed, multi-paradigm, garbage-collected
- [ ] History: Guido van Rossum, Python 2 vs Python 3, end of Python 2, release cycle
- [ ] Where Python is used: web, data, AI, automation, scripting, education, DevOps
- [ ] The Zen of Python (`import this`)
- [ ] Installing Python on Windows, macOS, Linux; adding Python to PATH
- [ ] Python versions and `python --version`; `python` vs `python3`; the `py` launcher on Windows
- [ ] The interactive shell (REPL): `>>>` prompt, `_` last result, `help()`, `dir()`, `exit()`
- [ ] Running a script: `python file.py`, the `.py` extension
- [ ] Editors and IDEs: VS Code, PyCharm, IDLE, Jupyter, Thonny, online editors
- [ ] How Python runs code: source → bytecode → Python Virtual Machine; `.pyc` files and `__pycache__`
- [ ] Implementations: CPython, PyPy, Jython, IronPython, MicroPython
- [ ] Reading official docs at docs.python.org; PEPs

### §2 Basic syntax and input/output

- [ ] Statements and expressions
- [ ] Indentation as block structure; spaces vs tabs; `IndentationError`
- [ ] Comments: single-line `#`, multi-line strings used as comments
- [ ] Docstrings (first look)
- [ ] Line continuation: backslash `\`, implicit inside brackets
- [ ] Multiple statements on one line with `;`
- [ ] Keywords list (`import keyword; keyword.kwlist`), soft keywords (`match`, `case`, `_`, `type`)
- [ ] Identifiers and naming rules; case sensitivity
- [ ] Naming conventions: snake\_case, PascalCase, UPPER\_CASE, leading underscore, dunder names
- [ ] `print()`: `sep`, `end`, `file`, `flush`, printing multiple values
- [ ] `input()`: always returns `str`; converting input to numbers
- [ ] The `pass` statement
- [ ] Shebang line `#!/usr/bin/env python3` and source encoding declaration
- [ ] `if __name__ == "__main__":` (first look)

### §3 Variables and data types

- [ ] Variables as names bound to objects; assignment
- [ ] Multiple assignment `a, b = 1, 2`; chained assignment `a = b = 0`; swapping `a, b = b, a`
- [ ] Dynamic typing; `type()`; `isinstance()`
- [ ] Object identity, type and value; `id()`
- [ ] Mutable vs immutable types
- [ ] `int`: unlimited size, binary `0b`, octal `0o`, hex `0x`, underscores in literals `1_000_000`
- [ ] `float`: precision issues (`0.1 + 0.2`), scientific notation, `inf`, `nan`
- [ ] `complex`: `3+4j`, `.real`, `.imag`, `abs()`
- [ ] `bool`: `True`, `False`; bool is a subclass of int
- [ ] `NoneType` and `None`
- [ ] Truthy and falsy values
- [ ] Type conversion (casting): `int()`, `float()`, `str()`, `bool()`, `list()`, `tuple()`, `set()`, `dict()`
- [ ] Implicit vs explicit conversion
- [ ] Constants by convention (UPPER\_CASE)
- [ ] `del` statement
- [ ] Number functions: `abs()`, `round()` (banker's rounding), `pow()`, `divmod()`, `min()`, `max()`, `sum()`
- [ ] `bin()`, `oct()`, `hex()`, `int(x, base)`
- [ ] `math` module basics: `sqrt`, `floor`, `ceil`, `pi`, `e`, `isclose`
- [ ] `decimal.Decimal` and `fractions.Fraction` for exact arithmetic

### §4 Operators

- [ ] Arithmetic: `+ - * / // % **`; true division vs floor division; modulo with negatives
- [ ] Comparison: `== != < > <= >=`; chained comparisons `1 < x < 10`
- [ ] Logical: `and`, `or`, `not`; short-circuit evaluation; `and`/`or` return operands
- [ ] Assignment operators: `+= -= *= /= //= %= **= &= |= ^= >>= <<=`
- [ ] Walrus operator `:=` (assignment expression)
- [ ] Identity: `is`, `is not`; `is` vs `==`; `is None`
- [ ] Membership: `in`, `not in`
- [ ] Bitwise: `& | ^ ~ << >>`
- [ ] Ternary (conditional) expression `a if cond else b`
- [ ] Operator precedence and associativity
- [ ] Unpacking operators `*` and `**` (first look)
- [ ] Matrix multiplication operator `@`
- [ ] Integer caching / interning (why `is` on small ints "works")

### §5 Strings

- [ ] String literals: single, double, triple quotes
- [ ] Escape sequences: `\n \t \\ \' \" \r \b \0 \u \x`
- [ ] Raw strings `r"..."`
- [ ] Strings are immutable sequences of Unicode characters
- [ ] Indexing, negative indexing, slicing `s[start:stop:step]`, reversing `s[::-1]`
- [ ] Concatenation `+`, repetition `*`, `len()`
- [ ] Case methods: `upper`, `lower`, `title`, `capitalize`, `swapcase`, `casefold`
- [ ] Searching: `find`, `rfind`, `index`, `rindex`, `count`, `startswith`, `endswith`, `in`
- [ ] Cleaning: `strip`, `lstrip`, `rstrip`, `removeprefix`, `removesuffix`
- [ ] Splitting and joining: `split`, `rsplit`, `splitlines`, `partition`, `rpartition`, `join`
- [ ] Replacing: `replace`, `translate`, `str.maketrans`, `expandtabs`
- [ ] Testing: `isdigit`, `isnumeric`, `isdecimal`, `isalpha`, `isalnum`, `isspace`, `isupper`, `islower`, `istitle`, `isidentifier`, `isprintable`, `isascii`
- [ ] Alignment: `center`, `ljust`, `rjust`, `zfill`
- [ ] Formatting: `%` operator (old style), `str.format()`, f-strings
- [ ] f-string details: expressions, `=` debugging `f"{x=}"`, format spec mini-language (width, alignment, precision, `,` and `_` separators, `%`, `e`, `b`, `x`), `!r !s !a`, nested quotes (3.12+)
- [ ] `string` module: constants (`ascii_letters`, `digits`, `punctuation`), `Template`
- [ ] `ord()` and `chr()`; Unicode code points
- [ ] Encoding and decoding: `encode()`, `decode()`, UTF-8, ASCII, errors argument
- [ ] `bytes`, `bytearray`, `memoryview` (first look)
- [ ] `repr()` vs `str()`
- [ ] String comparison and sorting (lexicographic)
- [ ] String interning
- [ ] Efficient building: `join` vs `+=` in loops
- [ ] Multi-line strings and `textwrap` (`dedent`, `fill`, `shorten`)

### §6 Control flow

- [ ] `if`, `elif`, `else`; nested conditionals
- [ ] Conditions with truthiness
- [ ] `match`/`case` structural pattern matching (3.10+): literal, capture, wildcard `_`, OR `|`, guard `if`, sequence, mapping, class patterns, `as`
- [ ] `while` loop; infinite loops `while True`
- [ ] `for` loop over any iterable
- [ ] `range()`: start, stop, step; counting backwards
- [ ] `break`, `continue`, `pass`
- [ ] `else` clause on `for` and `while`
- [ ] Nested loops; breaking out of nested loops
- [ ] `enumerate()` with `start`
- [ ] `zip()`, `zip(strict=True)`, `itertools.zip_longest`
- [ ] `reversed()`, `sorted()` in loops
- [ ] Looping over dicts: `.keys()`, `.values()`, `.items()`
- [ ] Loop patterns: counters, accumulators, flags, search, sentinel values

### §7 Built-in data structures

- [ ] Lists: creating, indexing, slicing, slice assignment, nested lists
- [ ] List methods: `append`, `extend`, `insert`, `remove`, `pop`, `clear`, `index`, `count`, `sort`, `reverse`, `copy`
- [ ] `sort()` vs `sorted()`; `key=`, `reverse=`; sort stability
- [ ] Lists as stacks and queues; why `collections.deque` for queues
- [ ] 2D lists (matrices) and the `[[0]*n]*m` trap
- [ ] Tuples: creating, single-element tuple `(1,)`, packing and unpacking, immutability, tuple methods `count`, `index`
- [ ] Extended unpacking `a, *rest = items`; ignoring values with `_`
- [ ] Named tuples: `collections.namedtuple`, `typing.NamedTuple`
- [ ] Sets: creating, `set()` vs `{}`, uniqueness, hashability requirement
- [ ] Set methods: `add`, `update`, `remove`, `discard`, `pop`, `clear`
- [ ] Set operations: union `|`, intersection `&`, difference `-`, symmetric difference `^`, `issubset`, `issuperset`, `isdisjoint`
- [ ] `frozenset`
- [ ] Dictionaries: creating, keys must be hashable, insertion order (3.7+)
- [ ] Dict access: `d[k]`, `get()`, `KeyError`, `in`
- [ ] Dict methods: `keys`, `values`, `items`, `update`, `pop`, `popitem`, `setdefault`, `clear`, `copy`, `fromkeys`
- [ ] Dict merge `|` and update `|=` (3.9+); `{**a, **b}`
- [ ] Dict views and their dynamic behaviour
- [ ] Nested dictionaries; JSON-like data
- [ ] Shallow copy vs deep copy (`copy.copy`, `copy.deepcopy`)
- [ ] Aliasing and references; mutating while iterating
- [ ] Common built-ins on collections: `len`, `min`, `max`, `sum`, `any`, `all`, `sorted`, `reversed`
- [ ] `bytes` and `bytearray` as sequences
- [ ] Time complexity of list, dict and set operations (Big-O)
- [ ] Choosing the right structure

### §8 Comprehensions

- [ ] List comprehensions
- [ ] Comprehensions with `if` filters and `if/else` expressions
- [ ] Nested comprehensions and flattening
- [ ] Dict comprehensions
- [ ] Set comprehensions
- [ ] Generator expressions (first look)
- [ ] Comprehension scope (loop variable does not leak)
- [ ] Readability limits: when to use a loop instead

### §9 Functions

- [ ] Defining with `def`; calling; return values; returning multiple values
- [ ] Implicit `return None`
- [ ] Parameters vs arguments
- [ ] Positional and keyword arguments
- [ ] Default parameter values; the mutable default argument trap
- [ ] `*args` and `**kwargs`
- [ ] Keyword-only parameters (after `*`)
- [ ] Positional-only parameters (before `/`)
- [ ] Argument unpacking at call site `f(*lst, **dct)`
- [ ] Docstrings and `help()`; `__doc__`
- [ ] Function annotations (first look)
- [ ] Scope: LEGB rule (Local, Enclosing, Global, Built-in)
- [ ] `global` and `nonlocal`
- [ ] Functions as first-class objects: assign, pass, return
- [ ] Nested (inner) functions
- [ ] Lambda functions and their limits
- [ ] Recursion: base case, recursion depth, `sys.setrecursionlimit`, recursion vs iteration
- [ ] Pass-by-object-reference ("call by sharing")
- [ ] Pure functions and side effects
- [ ] Function attributes: `__name__`, `__defaults__`, `__kwdefaults__`, `__code__`, `__annotations__`
- [ ] Built-in functions overview: all \~70 in `builtins` (`abs`, `all`, `any`, `ascii`, `bin`, `bool`, `breakpoint`, `bytearray`, `bytes`, `callable`, `chr`, `classmethod`, `compile`, `complex`, `delattr`, `dict`, `dir`, `divmod`, `enumerate`, `eval`, `exec`, `filter`, `float`, `format`, `frozenset`, `getattr`, `globals`, `hasattr`, `hash`, `help`, `hex`, `id`, `input`, `int`, `isinstance`, `issubclass`, `iter`, `len`, `list`, `locals`, `map`, `max`, `memoryview`, `min`, `next`, `object`, `oct`, `open`, `ord`, `pow`, `print`, `property`, `range`, `repr`, `reversed`, `round`, `set`, `setattr`, `slice`, `sorted`, `staticmethod`, `str`, `sum`, `super`, `tuple`, `type`, `vars`, `zip`, `__import__`, `aiter`, `anext`)

### §10 Modules and packages

- [ ] What a module is; `import module`, `from module import name`, `import x as y`
- [ ] `from module import *` and why to avoid it; `__all__`
- [ ] Creating your own modules
- [ ] Packages: folders with `__init__.py`; subpackages
- [ ] Namespace packages (no `__init__.py`)
- [ ] Absolute vs relative imports (`from . import x`, `from .. import y`)
- [ ] `__name__` and `if __name__ == "__main__":` in depth
- [ ] Running modules with `python -m`; `__main__.py`
- [ ] Module search path: `sys.path`, `PYTHONPATH`, site-packages
- [ ] Module caching: `sys.modules`; `importlib.reload()`
- [ ] Circular imports and how to fix them
- [ ] Module attributes: `__file__`, `__doc__`, `__package__`, `__spec__`
- [ ] `dir()` on a module
- [ ] Standard library vs third-party packages
- [ ] Lazy imports and import cost

### §11 File handling and I/O

- [ ] `open()`: modes `r w a x b t +`, `encoding`, `newline`, `buffering`
- [ ] Reading: `read()`, `readline()`, `readlines()`, iterating over a file line by line
- [ ] Writing: `write()`, `writelines()`, `print(file=...)`
- [ ] Closing files; `with open(...) as f` (context manager)
- [ ] File pointer: `seek()`, `tell()`
- [ ] Text vs binary files
- [ ] Working with paths: `os.path` (`join`, `exists`, `isfile`, `isdir`, `basename`, `dirname`, `splitext`, `abspath`)
- [ ] `pathlib.Path`: `/` operator, `read_text`, `write_text`, `exists`, `mkdir`, `iterdir`, `glob`, `rglob`, `stem`, `suffix`, `parent`, `resolve`
- [ ] Directories: `os.listdir`, `os.mkdir`, `os.makedirs`, `os.remove`, `os.rename`, `os.walk`, `os.scandir`
- [ ] `shutil`: `copy`, `copy2`, `copytree`, `move`, `rmtree`, `make_archive`, `disk_usage`
- [ ] `glob` module and wildcards
- [ ] CSV files: `csv.reader`, `csv.writer`, `DictReader`, `DictWriter`, dialects
- [ ] JSON: `json.load`, `json.loads`, `json.dump`, `json.dumps`, `indent`, `default`, custom encoders
- [ ] Pickle: `pickle.dump`/`load` and its security risk
- [ ] Other formats: `configparser` (INI), `tomllib` (TOML, 3.11+), `xml.etree.ElementTree`, `plistlib`, `shelve`
- [ ] Compressed files: `zipfile`, `tarfile`, `gzip`, `bz2`, `lzma`
- [ ] Temporary files: `tempfile`
- [ ] In-memory files: `io.StringIO`, `io.BytesIO`
- [ ] Standard streams: `sys.stdin`, `sys.stdout`, `sys.stderr`; redirection
- [ ] File encodings and `UnicodeDecodeError`
- [ ] Reading large files efficiently (chunks, generators)
- [ ] File permissions and metadata: `os.stat`, `os.chmod`
- [ ] Memory-mapped files: `mmap` *(advanced)*

### §12 Errors and exception handling

- [ ] Syntax errors vs runtime exceptions
- [ ] Reading a traceback
- [ ] `try`, `except`, `else`, `finally`
- [ ] Catching specific exceptions; multiple `except` blocks; tuple of exceptions
- [ ] `except Exception as e`; why bare `except:` is bad
- [ ] Raising exceptions: `raise`, re-raising with bare `raise`
- [ ] Exception chaining: `raise ... from ...`, `__cause__`, `__context__`, `from None`
- [ ] Custom exception classes; exception hierarchies
- [ ] Built-in exception hierarchy: `BaseException`, `Exception`, `ValueError`, `TypeError`, `KeyError`, `IndexError`, `AttributeError`, `NameError`, `ZeroDivisionError`, `FileNotFoundError`, `ImportError`, `ModuleNotFoundError`, `StopIteration`, `RuntimeError`, `RecursionError`, `OSError`, `PermissionError`, `TimeoutError`, `KeyboardInterrupt`, `SystemExit`, `NotImplementedError`, `AssertionError`, `UnicodeError`, `OverflowError`, `MemoryError`
- [ ] `assert` statement and `-O` flag
- [ ] Exception groups and `except*` (3.11+)
- [ ] Adding notes: `add_note()` (3.11+)
- [ ] `traceback` module
- [ ] EAFP vs LBYL coding styles
- [ ] Warnings: `warnings.warn`, warning filters, `DeprecationWarning`
- [ ] `sys.exit()` and exit codes
- [ ] Cleanup with `finally` and `atexit`

### §13 Object-oriented programming basics

- [ ] Classes vs objects (instances)
- [ ] Defining a class; `__init__` constructor; `self`
- [ ] Instance attributes vs class attributes
- [ ] Instance methods
- [ ] `@classmethod` and `cls`; alternative constructors
- [ ] `@staticmethod`
- [ ] The four pillars: encapsulation, abstraction, inheritance, polymorphism
- [ ] Encapsulation: public, `_protected` convention, `__private` and name mangling
- [ ] `@property`, setters and deleters; computed attributes
- [ ] `__str__` and `__repr__`
- [ ] `__dict__` of objects and classes
- [ ] `getattr`, `setattr`, `hasattr`, `delattr`
- [ ] Object lifecycle: `__new__` vs `__init__`, `__del__`
- [ ] Everything is an object; `type` and `object`

### §14 OOP intermediate

- [ ] Inheritance: single, multilevel, hierarchical
- [ ] Method overriding; `super()`
- [ ] Multiple inheritance and the diamond problem
- [ ] Method Resolution Order (MRO), `__mro__`, C3 linearization
- [ ] Mixins
- [ ] `isinstance()` vs `type()`; `issubclass()`
- [ ] Polymorphism and duck typing
- [ ] Composition vs inheritance
- [ ] Operator overloading with dunder (magic) methods:
  - [ ] Comparison: `__eq__`, `__ne__`, `__lt__`, `__le__`, `__gt__`, `__ge__`; `functools.total_ordering`
  - [ ] Arithmetic: `__add__`, `__sub__`, `__mul__`, `__truediv__`, `__floordiv__`, `__mod__`, `__pow__`, `__matmul__`, `__neg__`, `__pos__`, `__abs__`
  - [ ] Reflected and in-place: `__radd__`, `__iadd__` and friends
  - [ ] Containers: `__len__`, `__getitem__`, `__setitem__`, `__delitem__`, `__contains__`, `__iter__`, `__reversed__`, `__missing__`
  - [ ] Conversion: `__bool__`, `__int__`, `__float__`, `__index__`, `__format__`, `__bytes__`, `__hash__`
  - [ ] Callable objects: `__call__`
  - [ ] Attribute access: `__getattr__`, `__getattribute__`, `__setattr__`, `__delattr__`, `__dir__`
- [ ] `__hash__` and `__eq__` together; hashable custom objects
- [ ] `NotImplemented` vs `NotImplementedError`
- [ ] Dataclasses: `@dataclass`, `field()`, `default_factory`, `frozen`, `order`, `slots`, `kw_only`, `__post_init__`, `asdict`, `replace`
- [ ] Enums: `Enum`, `IntEnum`, `StrEnum`, `Flag`, `auto()`, `@unique`
- [ ] Abstract base classes: `abc.ABC`, `@abstractmethod`
- [ ] Class design: SOLID principles (first look)

### §15 Iterators and generators

- [ ] Iterable vs iterator
- [ ] The iterator protocol: `__iter__` and `__next__`; `iter()` and `next()`; `StopIteration`
- [ ] Writing a custom iterator class
- [ ] `iter(callable, sentinel)`
- [ ] Generator functions and `yield`
- [ ] Generator state and lazy evaluation
- [ ] Generator expressions in depth
- [ ] `yield from` and delegating generators
- [ ] Generator methods: `send()`, `throw()`, `close()`
- [ ] Generator return values
- [ ] Infinite generators; generator pipelines
- [ ] Memory benefits vs lists
- [ ] `itertools`: `count`, `cycle`, `repeat`, `chain`, `chain.from_iterable`, `islice`, `takewhile`, `dropwhile`, `filterfalse`, `compress`, `groupby`, `accumulate`, `starmap`, `tee`, `zip_longest`, `pairwise`, `batched` (3.12+), `product`, `permutations`, `combinations`, `combinations_with_replacement`
- [ ] Exhausted iterators and one-pass pitfalls

### §16 Closures and decorators

- [ ] Closures: capturing enclosing variables; `__closure__`, cell objects
- [ ] Late binding in closures (lambda-in-loop trap)
- [ ] Function factories
- [ ] Decorators: what `@decorator` means
- [ ] Writing a basic decorator; wrapping `*args, **kwargs`
- [ ] `functools.wraps` and preserving metadata
- [ ] Decorators with arguments (decorator factories)
- [ ] Stacking multiple decorators; order of application
- [ ] Class-based decorators (using `__call__`)
- [ ] Decorating classes
- [ ] Decorating methods
- [ ] Built-in decorators: `@property`, `@classmethod`, `@staticmethod`, `@functools.cache`, `@lru_cache`, `@cached_property`, `@singledispatch`, `@singledispatchmethod`, `@total_ordering`, `@dataclass`, `@contextmanager`, `@abstractmethod`, `@override` (3.12+)
- [ ] Practical decorators: timing, logging, retry, caching/memoization, authentication, rate limiting, validation

### §17 Context managers

- [ ] The `with` statement
- [ ] Context manager protocol: `__enter__`, `__exit__`; handling exceptions in `__exit__`
- [ ] `contextlib.contextmanager` decorator
- [ ] Multiple context managers in one `with`; parenthesized form (3.10+)
- [ ] `contextlib`: `suppress`, `closing`, `redirect_stdout`, `redirect_stderr`, `nullcontext`, `ExitStack`, `chdir` (3.11+)
- [ ] Async context managers: `__aenter__`, `__aexit__`, `asynccontextmanager`
- [ ] Use cases: files, locks, database transactions, timers, temporary state

### §18 Functional programming

- [ ] Functional style: immutability, pure functions, higher-order functions
- [ ] `map()`, `filter()`, `functools.reduce()`
- [ ] `sorted()` / `min()` / `max()` with `key`
- [ ] `functools`: `partial`, `partialmethod`, `reduce`, `cmp_to_key`, `cache`, `lru_cache`
- [ ] `operator` module: `itemgetter`, `attrgetter`, `methodcaller`, `add`, `mul`
- [ ] Comprehensions vs `map`/`filter`
- [ ] Currying and function composition
- [ ] Recursion and why Python has no tail-call optimization

### §19 Type hints (basics)

- [ ] Why type hints: readability, tooling, no runtime enforcement
- [ ] Annotating variables, parameters and return values
- [ ] Built-in generics: `list[int]`, `dict[str, int]`, `tuple[int, ...]`, `set[str]` (3.9+)
- [ ] `Optional[X]` and `X | None` (3.10+); `Union`
- [ ] `Any`, `None` return, `NoReturn`, `Never`
- [ ] `typing` module: `Callable`, `Iterable`, `Iterator`, `Sequence`, `Mapping`, `Literal`, `Final`, `ClassVar`
- [ ] Type aliases; `type` statement (3.12+)
- [ ] `TypedDict` and `NamedTuple`
- [ ] Static checkers: mypy, Pyright, Pylance
- [ ] `__annotations__` and `typing.get_type_hints`

### §20 Standard library tour

- [ ] `sys`: `argv`, `path`, `exit`, `version`, `platform`, `getsizeof`, `getrecursionlimit`, `stdin/stdout/stderr`
- [ ] `os`: environment variables (`os.environ`, `os.getenv`), `getcwd`, `chdir`, processes, `os.sep`, `cpu_count`
- [ ] `platform`, `getpass`, `shlex`
- [ ] `math`: trig, logs, `factorial`, `gcd`, `lcm`, `comb`, `perm`, `prod`, `dist`, `isqrt`, `inf`, `nan`
- [ ] `cmath` for complex math
- [ ] `random`: `random`, `randint`, `choice`, `choices`, `sample`, `shuffle`, `uniform`, `seed`, `gauss`
- [ ] `secrets` for secure randomness: `token_hex`, `token_urlsafe`, `choice`
- [ ] `statistics`: `mean`, `median`, `mode`, `stdev`, `variance`, `quantiles`
- [ ] `datetime`: `date`, `time`, `datetime`, `timedelta`, `timezone`; `now()`, `today()`, `strftime`, `strptime`, `isoformat`, `fromisoformat`
- [ ] Timezones: `zoneinfo` (3.9+), naive vs aware datetimes, UTC
- [ ] `time`: `time()`, `sleep()`, `perf_counter()`, `monotonic()`, `process_time()`
- [ ] `calendar` module
- [ ] `collections`: `Counter`, `defaultdict`, `OrderedDict`, `deque`, `namedtuple`, `ChainMap`, `UserDict`, `UserList`, `UserString`
- [ ] `heapq`: `heappush`, `heappop`, `heapify`, `nlargest`, `nsmallest`, `merge`
- [ ] `bisect`: `bisect_left`, `bisect_right`, `insort`
- [ ] `array` module
- [ ] `copy`, `pprint`, `reprlib`
- [ ] `enum`, `dataclasses`, `abc`, `types` (`SimpleNamespace`, `MappingProxyType`)
- [ ] `uuid`, `hashlib`, `hmac`, `base64`, `binascii`
- [ ] `struct` for binary data
- [ ] `difflib`, `textwrap`, `unicodedata`, `locale`, `gettext`
- [ ] `weakref` (first look)
- [ ] `argparse` (see §27)
- [ ] `subprocess` (see §31)
- [ ] `urllib`, `http`, `email`, `smtplib` (see §36)
- [ ] `sqlite3` (see §37)
- [ ] `itertools`, `functools`, `operator`, `contextlib`
- [ ] `graphlib.TopologicalSorter`
- [ ] `timeit`, `cProfile`, `tracemalloc` (see §33)
- [ ] `inspect`, `dis`, `ast` (see §29–§30)
- [ ] `sched`, `signal`, `queue`
- [ ] `turtle` and `tkinter` (fun first GUI)

### §21 Regular expressions and text processing

- [ ] `re` module: `search`, `match`, `fullmatch`, `findall`, `finditer`, `sub`, `subn`, `split`, `compile`, `escape`
- [ ] Match objects: `group()`, `groups()`, `groupdict()`, `start()`, `end()`, `span()`
- [ ] Metacharacters: `. ^ $ * + ? { } [ ] \ | ( )`
- [ ] Character classes: `\d \w \s \D \W \S \b \B`, custom `[a-z]`, negation `[^...]`
- [ ] Quantifiers: greedy vs lazy (`*?`, `+?`, `??`)
- [ ] Groups: capturing, non-capturing `(?:...)`, named `(?P<name>...)`, backreferences
- [ ] Lookahead and lookbehind: `(?=...)`, `(?!...)`, `(?<=...)`, `(?<!...)`
- [ ] Flags: `IGNORECASE`, `MULTILINE`, `DOTALL`, `VERBOSE`, `ASCII`
- [ ] Raw strings for patterns
- [ ] Common patterns: email, phone, URL, dates, passwords
- [ ] Catastrophic backtracking *(advanced)*
- [ ] The third-party `regex` module
- [ ] Text parsing without regex: `str` methods, `string.Template`, `fnmatch`

### §22 Environments and package management

- [ ] pip: `install`, `uninstall`, `list`, `show`, `freeze`, `install -r`, `--upgrade`, `-e` editable installs
- [ ] PyPI (Python Package Index)
- [ ] Version specifiers: `==`, `>=`, `~=`, `!=`; semantic versioning
- [ ] Virtual environments: `python -m venv`, activate/deactivate, why isolation matters
- [ ] `requirements.txt` and pinning
- [ ] Modern tools: uv, Poetry, PDM, Pipenv, Hatch
- [ ] `pyproject.toml` basics
- [ ] Lock files and reproducible installs
- [ ] Managing Python versions: pyenv, `uv python`, the `py` launcher
- [ ] Conda / Miniconda / mamba for data science
- [ ] `pipx` for installing CLI tools
- [ ] Environment variables and `.env` files (`python-dotenv`)
- [ ] Wheels vs source distributions; binary dependencies

### §23 Version control with Git

- [ ] `git init`, `clone`, `status`, `add`, `commit`, `log`, `diff`
- [ ] Branches: `branch`, `switch`/`checkout`, `merge`, `rebase`; resolving conflicts
- [ ] Remotes: `push`, `pull`, `fetch`; GitHub / GitLab
- [ ] `.gitignore` for Python (`__pycache__`, `.venv`, `.env`)
- [ ] Pull requests and code review
- [ ] Commit message conventions
- [ ] Pre-commit hooks (`pre-commit` framework)

### §24 Code quality and style

- [ ] PEP 8 style guide: naming, line length, whitespace, imports order, blank lines
- [ ] PEP 257 docstring conventions; Google, NumPy and reStructuredText docstring styles
- [ ] PEP 20 (Zen of Python)
- [ ] Pythonic idioms: EAFP, unpacking, `enumerate`, `zip`, comprehensions, `with`, truthiness, `join`
- [ ] Anti-patterns: mutable defaults, bare except, `range(len(x))`, wildcard imports, shadowing built-ins
- [ ] Formatters: Black, Ruff format, autopep8, isort
- [ ] Linters: Ruff, Flake8, Pylint
- [ ] Type checking in CI: mypy, Pyright
- [ ] Security linters: Bandit
- [ ] Code complexity: cyclomatic complexity, radon
- [ ] Refactoring techniques; clean code principles; DRY, KISS, YAGNI
- [ ] Documentation: README, Sphinx, MkDocs, docstrings to docs

### §25 Testing

- [ ] Why test: unit, integration, functional, end-to-end, regression tests
- [ ] `assert`-based tests
- [ ] `unittest`: `TestCase`, `setUp`, `tearDown`, `assertEqual` family, test discovery
- [ ] `doctest`
- [ ] pytest: test functions, plain `assert`, running and selecting tests, `-k`, `-x`, `-v`
- [ ] pytest fixtures: scope, `conftest.py`, `yield` fixtures, built-in fixtures (`tmp_path`, `capsys`, `monkeypatch`)
- [ ] Parametrized tests: `@pytest.mark.parametrize`
- [ ] Markers: `skip`, `skipif`, `xfail`, custom markers
- [ ] Testing exceptions: `pytest.raises`
- [ ] Mocking: `unittest.mock`, `Mock`, `MagicMock`, `patch`, `side_effect`, `return_value`, `autospec`
- [ ] Test coverage: coverage.py, `pytest-cov`
- [ ] Test-driven development (TDD)
- [ ] Property-based testing: Hypothesis
- [ ] Testing async code: `pytest-asyncio`
- [ ] Running tests in multiple environments: tox, nox
- [ ] Continuous integration: GitHub Actions
- [ ] Benchmark tests: `pytest-benchmark`

### §26 Debugging and logging

- [ ] Print debugging and its limits
- [ ] `pdb`: `breakpoint()`, `n`, `s`, `c`, `l`, `p`, `pp`, `w`, `b`, `q`; post-mortem debugging
- [ ] IDE debuggers: breakpoints, watches, step into/over/out, conditional breakpoints
- [ ] Reading tracebacks; `traceback` and `faulthandler`
- [ ] `logging` module: levels (DEBUG, INFO, WARNING, ERROR, CRITICAL)
- [ ] Loggers, handlers, formatters, filters; `getLogger(__name__)`
- [ ] `basicConfig`; file handlers; rotating handlers
- [ ] `logging.config.dictConfig`
- [ ] Logging exceptions: `logger.exception()`
- [ ] Structured logging (JSON logs, structlog); third-party loguru
- [ ] `rich` for pretty tracebacks and output
- [ ] `icecream` and `pprint` for quick inspection

### §27 Packaging, distribution and command-line apps

- [ ] Project layout: `src/` layout vs flat layout
- [ ] `pyproject.toml` in depth: `[project]`, dependencies, optional dependencies, entry points / `[project.scripts]`
- [ ] Build backends: setuptools, hatchling, flit, poetry-core; legacy `setup.py`
- [ ] Building wheels and sdists: `python -m build`
- [ ] Publishing to PyPI and TestPyPI with twine or `uv publish`
- [ ] Versioning and changelogs
- [ ] Licenses for open source
- [ ] Including data files; `importlib.resources`
- [ ] Package metadata: `importlib.metadata`
- [ ] Command-line arguments: `sys.argv`
- [ ] `argparse`: positional and optional arguments, types, defaults, `choices`, `nargs`, subcommands, help text
- [ ] Third-party CLI libraries: Click, Typer, Fire
- [ ] Terminal UIs: rich, Textual, curses, colorama
- [ ] Progress bars: tqdm
- [ ] Standalone executables: PyInstaller, Nuitka, cx\_Freeze, shiv, zipapp

### §28 Advanced OOP

- [ ] Descriptors: `__get__`, `__set__`, `__delete__`, `__set_name__`; data vs non-data descriptors
- [ ] How `property`, `classmethod`, `staticmethod` and methods are built on descriptors
- [ ] Attribute lookup order in detail
- [ ] `__slots__`: memory savings, restrictions, `__weakref__`
- [ ] `__init_subclass__` and `__class_getitem__`
- [ ] Abstract base classes in depth: `collections.abc` (`Iterable`, `Sequence`, `Mapping`, `MutableMapping`, `Hashable`, `Callable`, etc.), virtual subclasses with `register`, `__subclasshook__`
- [ ] Protocols and structural subtyping (`typing.Protocol`, `runtime_checkable`)
- [ ] Cooperative multiple inheritance with `super()`
- [ ] Bound vs unbound methods; method objects
- [ ] Singleton, immutable and value objects
- [ ] Copy protocol: `__copy__`, `__deepcopy__`
- [ ] Pickle protocol: `__getstate__`, `__setstate__`, `__reduce__`
- [ ] Context and iteration protocols on custom classes
- [ ] Rich comparison and ordering design
- [ ] `attrs` and Pydantic models

### §29 Metaprogramming and introspection

- [ ] Introspection: `type()`, `dir()`, `vars()`, `id()`, `callable()`, `isinstance()`
- [ ] `inspect` module: `signature`, `getmembers`, `getsource`, `isfunction`, `isclass`, `stack`, `currentframe`
- [ ] `type` as a class factory: `type(name, bases, dict)`
- [ ] Metaclasses: `__new__`, `__init__`, `__call__`, `__prepare__`; when to use them
- [ ] Class decorators vs metaclasses vs `__init_subclass__`
- [ ] Dynamic attribute and method creation
- [ ] `eval()`, `exec()`, `compile()` and their dangers
- [ ] `globals()` and `locals()`
- [ ] Abstract Syntax Trees: `ast.parse`, `ast.NodeVisitor`, `ast.NodeTransformer`, `ast.literal_eval`
- [ ] Bytecode: `dis` module, code objects
- [ ] Monkey patching
- [ ] Import hooks: finders, loaders, `importlib` machinery *(advanced)*
- [ ] Frame objects and `sys._getframe` *(advanced)*
- [ ] Plugin systems with entry points

### §30 Python internals and memory management

- [ ] CPython architecture: parser, compiler, bytecode, evaluation loop
- [ ] PyObject, reference counts, `sys.getrefcount()`
- [ ] Garbage collection: reference counting + cyclic GC; `gc` module, generations
- [ ] Memory allocation: pymalloc, arenas, pools *(advanced)*
- [ ] `sys.getsizeof()` and deep size
- [ ] Weak references: `weakref.ref`, `WeakValueDictionary`, `WeakKeyDictionary`, `finalize`
- [ ] Object interning: small integers, strings
- [ ] Mutable default and reference pitfalls explained by the object model
- [ ] Namespaces and scopes internally
- [ ] How dicts and sets are implemented (hash tables, open addressing, compact dicts)
- [ ] How lists are implemented (dynamic arrays, over-allocation)
- [ ] The Global Interpreter Lock (GIL): what it is, why it exists
- [ ] Free-threaded Python (no-GIL build, PEP 703, 3.13+)
- [ ] Specializing adaptive interpreter (3.11+) and the experimental JIT (3.13+)
- [ ] Subinterpreters (PEP 734) *(advanced)*
- [ ] The C API and writing C extensions *(advanced)*
- [ ] Buffer protocol and `memoryview`

### §31 Concurrency and parallelism

- [ ] Concurrency vs parallelism; CPU-bound vs I/O-bound work
- [ ] Processes vs threads vs coroutines
- [ ] `threading`: `Thread`, `start`, `join`, daemon threads, `current_thread`
- [ ] Thread synchronization: `Lock`, `RLock`, `Semaphore`, `BoundedSemaphore`, `Event`, `Condition`, `Barrier`, `Timer`
- [ ] Race conditions, deadlocks, livelocks, starvation
- [ ] Thread-safe queues: `queue.Queue`, `LifoQueue`, `PriorityQueue`; producer-consumer pattern
- [ ] Thread-local data: `threading.local`
- [ ] `multiprocessing`: `Process`, `Pool`, `map`, `starmap`, `apply_async`, start methods (fork, spawn, forkserver)
- [ ] Sharing data between processes: `Queue`, `Pipe`, `Value`, `Array`, `Manager`, `shared_memory`
- [ ] `concurrent.futures`: `ThreadPoolExecutor`, `ProcessPoolExecutor`, `submit`, `map`, `as_completed`, `Future`
- [ ] `subprocess`: `run`, `Popen`, `check_output`, capturing output, `shell=True` risks
- [ ] Signals: `signal` module
- [ ] Choosing the right concurrency model

### §32 Asynchronous programming

- [ ] Event loop concept; cooperative multitasking
- [ ] `async def` and coroutines; `await`
- [ ] `asyncio.run()`
- [ ] Tasks: `create_task`, `gather`, `wait`, `wait_for`, `as_completed`, `TaskGroup` (3.11+)
- [ ] Timeouts: `asyncio.timeout()` (3.11+)
- [ ] Cancellation and `CancelledError`
- [ ] Async sync primitives: `asyncio.Lock`, `Semaphore`, `Event`, `Queue`
- [ ] Async iterators and `async for`; async generators
- [ ] Async context managers and `async with`
- [ ] Async comprehensions
- [ ] Running blocking code: `asyncio.to_thread`, `run_in_executor`
- [ ] Streams: `open_connection`, `start_server`
- [ ] Futures and low-level loop APIs
- [ ] `contextvars` for async-safe context
- [ ] Async libraries: aiohttp, httpx, aiofiles, asyncpg; uvloop; Trio and AnyIO
- [ ] Debugging asyncio: debug mode, common mistakes (forgetting `await`, blocking the loop)

### §33 Performance and optimization

- [ ] Measure first: "premature optimization"
- [ ] Timing: `timeit`, `time.perf_counter`
- [ ] Profiling: `cProfile`, `profile`, `pstats`, snakeviz, py-spy, Scalene, line\_profiler
- [ ] Memory profiling: `tracemalloc`, memory\_profiler, memray
- [ ] Algorithmic complexity and choosing data structures
- [ ] Faster idioms: local variables, built-ins, comprehensions, `join`, sets for membership, avoiding repeated attribute lookups
- [ ] Caching and memoization
- [ ] Generators and lazy evaluation for memory
- [ ] `__slots__` for memory
- [ ] NumPy vectorization
- [ ] Compiling for speed: Cython, Numba, mypyc, PyPy
- [ ] Rust and C extensions: PyO3, maturin, ctypes, cffi, pybind11
- [ ] Concurrency for throughput

### §34 Advanced typing

- [ ] Generics: `TypeVar`, bound and constrained TypeVars, `Generic[T]`
- [ ] New generic syntax: `def f[T](x: T)`, `class Box[T]` (3.12+)
- [ ] Variance: covariant, contravariant, invariant
- [ ] `ParamSpec`, `Concatenate`, `TypeVarTuple`, `Unpack`
- [ ] `Protocol` for structural typing
- [ ] `overload`
- [ ] `Self`, `LiteralString`, `TypeGuard`, `TypeIs` (3.13+), `Required`, `NotRequired`, `ReadOnly`
- [ ] `Annotated` and metadata
- [ ] `NewType`
- [ ] `cast`, `TYPE_CHECKING`, forward references, `from __future__ import annotations`
- [ ] Deferred evaluation of annotations (PEP 649, 3.14)
- [ ] Typing decorators properly
- [ ] Stub files (`.pyi`), typeshed, `py.typed`
- [ ] Runtime validation: Pydantic, beartype, typeguard
- [ ] Strict mode in mypy/Pyright

### §35 Design patterns and architecture

- [ ] SOLID principles in Python
- [ ] Creational patterns: Factory, Abstract Factory, Builder, Prototype, Singleton (and the module-as-singleton idiom)
- [ ] Structural patterns: Adapter, Decorator, Facade, Proxy, Composite, Bridge, Flyweight
- [ ] Behavioral patterns: Strategy, Observer, Command, Iterator, State, Template Method, Chain of Responsibility, Visitor, Mediator, Memento
- [ ] Pythonic replacements for patterns (first-class functions, modules, duck typing)
- [ ] Dependency injection
- [ ] Layered, hexagonal (ports and adapters) and clean architecture
- [ ] Repository and Unit of Work patterns
- [ ] Event-driven architecture; pub/sub
- [ ] Monolith vs microservices
- [ ] Configuration management (12-factor app)

### §36 Networking, web protocols and APIs

- [ ] Networking basics: IP, TCP, UDP, ports, DNS
- [ ] `socket` module: TCP and UDP clients and servers, `bind`, `listen`, `accept`, `connect`, `send`, `recv`
- [ ] `selectors` and non-blocking sockets
- [ ] `socketserver`
- [ ] SSL/TLS: `ssl` module
- [ ] HTTP basics: methods, status codes, headers, cookies, sessions
- [ ] `urllib.request`, `urllib.parse`; `http.client`, `http.server`
- [ ] `requests` library: `get`, `post`, params, headers, JSON, sessions, timeouts, retries, auth
- [ ] `httpx` (sync + async)
- [ ] Consuming REST APIs; pagination; rate limits; API keys and OAuth
- [ ] GraphQL clients
- [ ] WebSockets: `websockets` library
- [ ] gRPC and Protocol Buffers
- [ ] Email: `smtplib`, `imaplib`, `email` package
- [ ] FTP and SSH: `ftplib`, paramiko, Fabric
- [ ] `ipaddress` module

### §37 Databases, persistence and secure coding

- [ ] SQL fundamentals: SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, indexes, transactions
- [ ] `sqlite3`: connections, cursors, `execute`, parameterized queries, `commit`, `row_factory`
- [ ] DB-API 2.0 (PEP 249)
- [ ] PostgreSQL (psycopg), MySQL (mysql-connector, PyMySQL) drivers
- [ ] ORMs: SQLAlchemy (Core and ORM), Django ORM, SQLModel, Peewee, Tortoise
- [ ] Migrations: Alembic
- [ ] Connection pooling
- [ ] NoSQL: MongoDB (pymongo), Redis (redis-py), Elasticsearch
- [ ] Caching layers
- [ ] Serialization formats: JSON, MessagePack, Protocol Buffers, Avro, Parquet
- [ ] Security: SQL injection and parameterized queries
- [ ] Security: safe handling of secrets, `.env`, secret managers
- [ ] Security: password hashing (bcrypt, argon2, `hashlib.scrypt`), never storing plain passwords
- [ ] Security: dangers of `eval`, `pickle`, `yaml.load`, `shell=True`
- [ ] Security: input validation and sanitization
- [ ] Security: cryptography library (Fernet, AES, RSA)
- [ ] Security: dependency auditing (pip-audit, Safety), supply-chain risks
- [ ] Security: OWASP Top 10 for Python web apps

### §38 Web development

- [ ] How the web works: client/server, HTTP request/response, HTML/CSS/JS basics
- [ ] WSGI and ASGI
- [ ] Flask: routes, templates (Jinja2), forms, blueprints, sessions, extensions
- [ ] FastAPI: path/query params, Pydantic models, dependency injection, automatic docs, background tasks
- [ ] Django: project vs app, MVT, models, ORM, migrations, admin, views, URLs, templates, forms, auth, middleware, signals
- [ ] Django REST Framework: serializers, viewsets, routers, permissions
- [ ] Other frameworks: Starlette, Litestar, Sanic, Pyramid, Tornado, Bottle
- [ ] REST API design: resources, status codes, versioning, pagination
- [ ] Authentication: sessions, JWT, OAuth2, API keys
- [ ] CORS, CSRF, XSS protection
- [ ] Templates and static files
- [ ] Background jobs: Celery, RQ, Dramatiq, arq
- [ ] Caching with Redis
- [ ] WebSockets in Django Channels / FastAPI
- [ ] Servers: Gunicorn, Uvicorn, Hypercorn; Nginx reverse proxy
- [ ] Python in the browser and front-end: HTMX, PyScript, Reflex, Streamlit, Gradio, NiceGUI

### §39 Data science and analysis

- [ ] Jupyter Notebook / JupyterLab; magic commands; Google Colab
- [ ] NumPy: `ndarray`, dtypes, shape, reshape, indexing, slicing, boolean masks, broadcasting, ufuncs, aggregation, linear algebra, random
- [ ] pandas: `Series`, `DataFrame`, reading CSV/Excel/SQL/JSON, `loc`/`iloc`, filtering, `groupby`, `merge`/`join`, `pivot_table`, `melt`, `apply`, missing data, dtypes, datetime index, resampling, `MultiIndex`
- [ ] Polars as a fast DataFrame alternative; DuckDB
- [ ] Data cleaning and wrangling
- [ ] Exploratory data analysis (EDA)
- [ ] Visualization: Matplotlib (figures, axes, subplots), Seaborn, Plotly, Bokeh, Altair
- [ ] Dashboards: Streamlit, Dash, Panel
- [ ] Statistics: SciPy stats, statsmodels, hypothesis testing
- [ ] Working with Excel: openpyxl, xlsxwriter
- [ ] Big data: PySpark, Dask, Ray

### §40 Machine learning and AI

- [ ] Math foundations: linear algebra, calculus, probability, statistics
- [ ] scikit-learn: estimators, `fit`/`predict`, train/test split, pipelines, preprocessing, cross-validation, metrics, grid search
- [ ] Supervised learning: regression, classification, decision trees, random forests, gradient boosting (XGBoost, LightGBM, CatBoost), SVM, KNN
- [ ] Unsupervised learning: clustering (k-means, DBSCAN), PCA, dimensionality reduction
- [ ] Deep learning: PyTorch (tensors, autograd, `nn.Module`, training loops, DataLoader), TensorFlow/Keras, JAX
- [ ] Computer vision: OpenCV, Pillow, torchvision
- [ ] Natural language processing: NLTK, spaCy, Hugging Face Transformers
- [ ] Large language models: LLM APIs (Anthropic, OpenAI SDKs), prompt engineering, embeddings, RAG, vector databases, agents and tool use, LangChain/LlamaIndex
- [ ] Model evaluation and experiment tracking: MLflow, Weights & Biases
- [ ] Model deployment: saving models, serving with FastAPI, ONNX, BentoML
- [ ] Reinforcement learning basics: Gymnasium

### §41 Automation and scripting

- [ ] Automating files and folders (`os`, `shutil`, `pathlib`)
- [ ] Web scraping: requests + BeautifulSoup, lxml, Scrapy; robots.txt and ethics
- [ ] Browser automation: Selenium, Playwright
- [ ] Office automation: openpyxl (Excel), python-docx (Word), python-pptx (PowerPoint)
- [ ] PDF: pypdf, pdfplumber, ReportLab
- [ ] Images: Pillow
- [ ] Email and messaging automation; Slack/Telegram/Discord bots
- [ ] Keyboard and mouse automation: pyautogui, keyboard, pynput
- [ ] Scheduling: `schedule`, APScheduler, cron, Windows Task Scheduler
- [ ] System administration: psutil, subprocess, shell scripting replacement
- [ ] Working with APIs (Google, GitHub, etc.)

### §42 DevOps, cloud and deployment

- [ ] Linux command-line basics for Python developers
- [ ] Docker: Dockerfile for Python apps, multi-stage builds, docker compose
- [ ] CI/CD pipelines: GitHub Actions, GitLab CI
- [ ] Cloud SDKs: boto3 (AWS), Azure SDK, Google Cloud client libraries
- [ ] Serverless: AWS Lambda, Google Cloud Functions
- [ ] Infrastructure as code: Pulumi, AWS CDK; Ansible
- [ ] Kubernetes basics
- [ ] Configuration and secrets in production
- [ ] Monitoring and observability: Prometheus client, OpenTelemetry, Sentry
- [ ] Deployment platforms: Render, Railway, Fly.io, Heroku, PythonAnywhere, VPS

### §43 GUI and desktop applications

- [ ] Tkinter: widgets, layouts (`pack`, `grid`, `place`), events, `ttk`
- [ ] PyQt / PySide: widgets, signals and slots, Qt Designer
- [ ] Kivy (desktop and mobile)
- [ ] wxPython, Dear PyGui, Flet, Toga/BeeWare
- [ ] Packaging desktop apps (PyInstaller)

### §44 Games, graphics and multimedia

- [ ] Pygame: game loop, sprites, events, collision, sound
- [ ] Arcade, Pyglet, Ursina, Panda3D, Godot with Python bindings
- [ ] `turtle` graphics
- [ ] Audio: pydub, sounddevice, librosa
- [ ] Video: moviepy, OpenCV, ffmpeg-python
- [ ] 3D and scientific visualization: Blender Python API, VTK, PyVista

### §45 Other domains

- [ ] Scientific computing: SciPy, SymPy, Astropy, Biopython
- [ ] Cybersecurity: Scapy, socket tools, hashing, pwntools, network scanners (ethical use)
- [ ] Embedded and IoT: MicroPython, CircuitPython, Raspberry Pi (GPIO), Arduino via pyserial
- [ ] Finance: yfinance, QuantLib, backtesting libraries
- [ ] Geospatial: GeoPandas, Shapely, Folium
- [ ] Blockchain: web3.py
- [ ] Mobile: Kivy, BeeWare
- [ ] Competitive programming in Python: fast I/O, recursion limits, `sys.stdin.readline`
- [ ] Data structures and algorithms in Python: arrays, linked lists, stacks, queues, hash maps, trees, BST, heaps, tries, graphs, BFS, DFS, Dijkstra, sorting algorithms, binary search, two pointers, sliding window, dynamic programming, backtracking, greedy

### §46 Python versions, PEPs and community

- [ ] Python 3 release timeline and support lifecycle (each version supported about 5 years)
- [ ] Notable features by version: 3.6 f-strings; 3.7 dataclasses, ordered dicts; 3.8 walrus, positional-only params; 3.9 dict union, built-in generics, zoneinfo; 3.10 `match`, `X | Y` types; 3.11 speed-ups, exception groups, `tomllib`, `TaskGroup`; 3.12 type parameter syntax, f-string improvements, `@override`; 3.13 free-threaded build, experimental JIT, new REPL; 3.14 deferred annotations, template strings (t-strings), multiple interpreters in the stdlib
- [ ] `from __future__` imports
- [ ] Reading and following PEPs; the Python Steering Council
- [ ] Contributing to open source; contributing to CPython
- [ ] Community: PyCon, Python Discord, Real Python, Python Weekly, local user groups

## A–Z quick index

Look up any term here; the § number points to its section in the Complete topic index.

| Letter | Terms (§ section) |
| --- | --- |
| A | ABC §14 §28, `abs` §3, `all`/`any` §7, annotations §19, argparse §27, `*args` §9, arithmetic operators §4, `array` §20, `assert` §12, AST §29, `async`/`await` §32, asyncio §32, `attrs` §28, attribute lookup §28 |
| B | backreferences §21, Big-O §7, `bisect` §20, bitwise operators §4, Black §24, `bool` §3, `break` §6, `breakpoint()` §26, built-in functions §9, `bytearray` §5, `bytes` §5, bytecode §1 §29 |
| C | `callable` §29, `ChainMap` §20, class §13, `@classmethod` §13, closures §16, `collections` §20, comments §2, comparison operators §4, complex numbers §3, comprehensions §8, `concurrent.futures` §31, context managers §17, `continue` §6, `copy`/`deepcopy` §7, `Counter` §20, CPython §1 §30, CSV §11, Cython §33 |
| D | dataclasses §14, `datetime` §20, debugging §26, `Decimal` §3, decorators §16, `defaultdict` §20, `del` §3, `deque` §20, descriptors §28, design patterns §35, dict §7, dict comprehension §8, `dir()` §1, `dis` §29, Django §38, docstrings §24, Docker §42, duck typing §14 |
| E | EAFP §12, `elif`/`else` §6, encoding §5, entry points §27, `enum` §14, `enumerate` §6, environment variables §20 §22, `eval`/`exec` §29, event loop §32, exception groups §12, exceptions §12, `ExitStack` §17 |
| F | f-strings §5, FastAPI §38, file handling §11, `filter` §18, `finally` §12, Flask §38, `float` §3, `for` §6, `Fraction` §3, free-threading §30, `frozenset` §7, functions §9, `functools` §18, `__future__` §46 |
| G | garbage collection §30, generators §15, generics §34, `getattr` §13, GIL §30, Git §23, `global` §9, `glob` §11, `groupby` §15 |
| H | `hash` §14, `hashlib` §20, `heapq` §20, `help()` §1, higher-order functions §18, HTTP §36, httpx §36 |
| I | identity operators §4, IDEs §1, `if` §6, immutability §3, `import` §10, `importlib` §10 §29, indentation §2, inheritance §14, `__init__` §13, `__init_subclass__` §28, `input()` §2, `inspect` §29, `int` §3, interning §30, `io` §11, `is` vs `==` §4, `isinstance` §3, iterators §15, `itertools` §15 |
| J | JIT §30, `join` §5, JSON §11, Jupyter §39 |
| K | keyword-only parameters §9, keywords §2, `**kwargs` §9 |
| L | lambda §9, LEGB rule §9, linters §24, list §7, list comprehension §8, `locals()` §29, `logging` §26, loops §6, `lru_cache` §16 |
| M | magic (dunder) methods §14, `map` §18, `match`/`case` §6, `math` §20, membership operators §4, memory management §30, metaclasses §29, mixins §14, mocking §25, modules §10, MRO §14, `multiprocessing` §31, mutable vs immutable §3, mypy §19 |
| N | `namedtuple` §7, name mangling §13, `__name__ == "__main__"` §10, namespaces §30, `NewType` §34, `next()` §15, `None` §3, `nonlocal` §9, `NotImplemented` §14, NumPy §39 |
| O | `object` §13, OOP §13 §14, `open()` §11, operator overloading §14, `operator` module §18, operator precedence §4, `Optional` §19, ORM §37, `os` §20, `overload` §34 |
| P | packages §10, packaging §27, pandas §39, `ParamSpec` §34, `partial` §18, `pass` §2, `pathlib` §11, `pdb` §26, PEP 8 §24, pickle §11, pip §22, polymorphism §14, positional-only parameters §9, `print()` §2, profiling §33, `@property` §13, `Protocol` §28 §34, Pydantic §28 §38, PyPI §22, `pyproject.toml` §27, pytest §25, PyTorch §40 |
| Q | `queue` §31 |
| R | `raise` §12, `random` §20, `range` §6, raw strings §5, `re` (regex) §21, recursion §9, reference counting §30, `repr` §5, requests §36, `return` §9, `reversed` §6, Ruff §24 |
| S | scope §9, scikit-learn §40, `secrets` §20, security §37, `self` §13, `send()` §15, set §7, `shutil` §11, slicing §5, `__slots__` §28, sockets §36, `sorted` §7, SQLAlchemy §37, `sqlite3` §37, `@staticmethod` §13, `statistics` §20, strings §5, `subprocess` §31, `super()` §14, `sys` §20 |
| T | template strings (t-strings) §46, ternary operator §4, testing §25, `textwrap` §5, `threading` §31, `time` §20, `timeit` §33, Tkinter §43, `tomllib` §11, traceback §12, truthy/falsy §3, `try`/`except` §12, tuple §7, type conversion §3, type hints §19 §34, `TypedDict` §19, `TypeVar` §34 |
| U | Unicode §5, `Union` §19, `unittest` §25, unpacking §7, `urllib` §36, uv §22, `uuid` §20 |
| V | variables §3, variance §34, `vars()` §29, virtual environments §22 |
| W | walrus operator `:=` §4, `warnings` §12, weak references §30, web scraping §41, WebSockets §36, `while` §6, `with` §17, WSGI/ASGI §38 |
| X | XML §11, XGBoost §40 |
| Y | `yield` §15, `yield from` §15, YAML §37 |
| Z | Zen of Python §1, `zip` §6, `zipfile` §11, `zoneinfo` §20 |

## Projects and resources

Build at least three projects per level; the last one at each level should take a full week or more.

| Level | Project ideas |
| --- | --- |
| Beginner | Calculator, number guessing, rock-paper-scissors, tip calculator, unit converter, password generator, Mad Libs, to-do list, contact book, quiz game, hangman, tic-tac-toe |
| Intermediate | Expense tracker (CSV/JSON), file organizer, log analyzer, weather app using an API, web scraper, URL shortener, Markdown-to-HTML converter, inventory system with classes, CLI tool with argparse and tests, Flask blog |
| Advanced | Async web crawler, multi-client chat server, REST API with FastAPI + PostgreSQL + auth + Docker, mini ORM with descriptors and metaclasses, task queue, plugin-based app, a Python package published to PyPI, an LLM-powered assistant with tool use |
| Capstone | One deployed, tested, documented project in your specialization track |

Resources:

- Official: [Python Tutorial](https://docs.python.org/3/tutorial/), [Standard Library reference](https://docs.python.org/3/library/), [Language reference](https://docs.python.org/3/reference/), [PEP index](https://peps.python.org/)
- Beginner books: *Automate the Boring Stuff with Python* (Al Sweigart, free online), *Python Crash Course* (Eric Matthes)
- Intermediate/advanced books: *Fluent Python* (Luciano Ramalho), *Effective Python* (Brett Slatkin), *Python Cookbook* (Beazley & Jones), *Architecture Patterns with Python* (Percival & Gregory), *High Performance Python* (Gorelick & Ozsvald), *CPython Internals* (Anthony Shaw)
- Courses and tutorials: [Real Python](https://realpython.com/), CS50's Introduction to Programming with Python (Harvard, free), freeCodeCamp Python courses
- Practice: [Exercism Python track](https://exercism.org/tracks/python), HackerRank, LeetCode, Codewars, Advent of Code, Project Euler
- Packaging guide: [Python Packaging User Guide](https://packaging.python.org/)
