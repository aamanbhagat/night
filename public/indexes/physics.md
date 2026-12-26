# Physics Mastery: Zero to Rocket Science Roadmap & Complete Topic Index

10 Dec 2026 · @Aman

## How to use this roadmap

Going from basic physics to rocket science takes about 4 years at 1–2 hours a day. The path has 8 phases: phases 0–3 cover school and first-year university physics, phase 4 advanced theory, and phases 5–6 the aerospace engineering that rocket science is built on.

- **Roadmap** tells you the order, the time each phase takes and its checkpoint.
- **Complete topic index** lists every topic, small ones included, in 39 numbered areas you can tick off.
- **A–Z quick index** is an alphabetical lookup of terms.

Physics runs on maths, so learn it alongside the Mathematics Mastery roadmap. Rough pairing: algebra and trigonometry before mechanics; calculus before or with phase 1; vector calculus before electromagnetism; linear algebra and ODEs before phase 4; PDEs and numerical methods before phase 5.

Study method that works:

1. Understand the concept, then derive the key equations yourself.
2. Solve 15–30 problems per topic. Draw a diagram, list knowns, check units and limiting cases every time.
3. Estimate before you calculate (Fermi problems) so you can spot wrong answers.
4. Do experiments and simulations: a phone's sensors, PhET simulations, Python models.
5. From phase 5 on, model real hardware: rockets, engines, orbits.

Topics marked *(advanced)* can be skipped on a first pass.

## Roadmap

Each phase ends with a project and a checkpoint. Section numbers (§1, §2 …) point to the Complete topic index.

### Phase 0 — Maths toolkit and measurement (months 1–3)

- Learn: algebra, trigonometry, vectors, basic calculus, units, dimensional analysis, errors. Index §1–§2.
- Checkpoint: resolve vectors into components; check any formula with dimensional analysis.

### Phase 1 — Classical mechanics (months 4–9)

- Learn: kinematics, Newton's laws, energy, momentum, rotation, gravitation. Index §3–§8.
- Project: simulate projectile motion with air drag in Python; build a water-bottle rocket and predict its peak height.
- Checkpoint: solve multi-body pulley and incline problems; derive Kepler's third law for circular orbits.

### Phase 2 — Oscillations, waves, matter and heat (months 10–14)

- Learn: simple harmonic motion, waves, sound, properties of matter, fluids, thermodynamics, kinetic theory. Index §9–§14.
- Project: measure g with a pendulum; model a heat engine cycle.
- Checkpoint: apply Bernoulli's equation; compute Carnot efficiency and entropy changes.

### Phase 3 — Electromagnetism, optics and modern physics (months 15–21)

- Learn: electrostatics, circuits, magnetism, induction, AC, Maxwell's equations, optics, atoms and nuclei, electronics. Index §15–§22.
- Project: build simple circuits with an Arduino and sensors; simulate electric field lines.
- Checkpoint: use Gauss's and Ampère's laws; explain the photoelectric effect quantitatively.

### Phase 4 — Advanced physics (months 22–30)

- Learn: Lagrangian and Hamiltonian mechanics, special relativity, quantum mechanics, nuclear and particle physics, condensed matter. Index §23–§27.
- Checkpoint: derive equations of motion with a Lagrangian; solve the particle in a box and the hydrogen atom.

### Phase 5 — Aerospace engineering foundations (months 31–38)

- Learn: fluid dynamics, aerodynamics, compressible flow and nozzles, heat transfer, combustion and propellant chemistry. Index §28–§31.
- Project: design a converging–diverging nozzle for a given chamber pressure and compute exit Mach number; run a basic airfoil CFD case.
- Checkpoint: use isentropic flow tables and normal-shock relations without notes.

### Phase 6 — Rocket science (months 39–48)

- Learn: rocket propulsion, engine types, orbital mechanics, flight dynamics and guidance, structures and materials, launch vehicle and mission design, re-entry. Index §32–§37.
- Project: size a two-stage launch vehicle to low Earth orbit with the rocket equation; simulate a launch trajectory and a Hohmann transfer in Python; build and fly a certified model rocket (with a club, following safety codes).
- Checkpoint: compute delta-v budgets for an Earth-to-Moon mission; explain why staging works.

### Phase 7 — Beyond (month 49 onward)

- Learn: general relativity, astrophysics, cosmology, computational physics and industry tools. Index §38–§39.
- Tracks: propulsion engineering, astrodynamics and mission design, GNC, structures, spacecraft systems, astrophysics research.

## Complete topic index

This index covers 39 areas, from units and measurement to launch-vehicle design, with every small topic listed. Tick each box once you can solve problems on it unaided.

### §1 Maths toolkit for physics

- [ ] Algebra, rearranging formulas, graphs and proportionality
- [ ] Trigonometry: ratios, identities, small-angle approximations (sin θ ≈ θ)
- [ ] Scalars and vectors; components; unit vectors; dot and cross products
- [ ] Differentiation and integration for physics (rates, areas under graphs)
- [ ] Series expansions and approximations (binomial, Taylor)
- [ ] Differential equations: exponential decay, SHM, damped oscillations
- [ ] Vector calculus: gradient, divergence, curl, line/surface/volume integrals
- [ ] Coordinate systems: Cartesian, polar, cylindrical, spherical
- [ ] Complex numbers and phasors
- [ ] Linear algebra: matrices, eigenvalues (for coupled systems and QM)
- [ ] Fourier series and transforms
- [ ] Probability and statistics for data analysis
- [ ] Tensors and index notation *(advanced)*

### §2 Units, measurement and errors

- [ ] What physics is; the scientific method; models and approximations
- [ ] SI base units: metre, kilogram, second, ampere, kelvin, mole, candela; the 2019 redefinition using fixed constants
- [ ] Derived units: newton, joule, watt, pascal, coulomb, volt, ohm, tesla, hertz
- [ ] Prefixes (pico to tera) and unit conversion; CGS and imperial units
- [ ] Dimensional analysis: checking equations, deriving relations, Buckingham π theorem
- [ ] Significant figures; order-of-magnitude estimates; Fermi problems
- [ ] Measuring instruments: vernier calipers, screw gauge, stopwatch, multimeter
- [ ] Errors: systematic vs random, absolute, relative, percentage; propagation of errors
- [ ] Precision vs accuracy; least count
- [ ] Graphs: linearizing data, gradients, best-fit lines, error bars
- [ ] Fundamental constants: c, G, h, ħ, e, k\_B, N\_A, ε₀, μ₀

### §3 Kinematics

- [ ] Frames of reference; position, distance, displacement
- [ ] Speed vs velocity; average and instantaneous values
- [ ] Acceleration; uniform and non-uniform motion
- [ ] Motion graphs: x–t, v–t, a–t; slopes and areas
- [ ] Equations of motion (SUVAT) and their derivation
- [ ] Free fall; acceleration due to gravity g
- [ ] Motion in 2D and 3D using vectors
- [ ] Projectile motion: range, maximum height, time of flight; projectiles on inclines
- [ ] Uniform circular motion; centripetal acceleration; angular velocity
- [ ] Non-uniform circular motion; tangential acceleration
- [ ] Relative velocity; river-boat and rain-umbrella problems
- [ ] Motion with variable acceleration using calculus
- [ ] Galilean transformations

### §4 Newton's laws and forces

- [ ] Force; inertia; mass vs weight
- [ ] Newton's first, second and third laws
- [ ] Free-body diagrams
- [ ] Types of forces: gravity, normal, tension, friction, spring, drag, buoyancy, contact forces
- [ ] Fundamental forces: gravitational, electromagnetic, strong, weak
- [ ] Equilibrium of a particle; Lami's theorem
- [ ] Pulleys and connected bodies; Atwood machine
- [ ] Inclined planes
- [ ] Friction: static, kinetic, rolling; coefficients; angle of repose
- [ ] Hooke's law; springs in series and parallel
- [ ] Dynamics of circular motion: banking of roads, vertical circles, conical pendulum
- [ ] Inertial vs non-inertial frames; pseudo (fictitious) forces; centrifugal force
- [ ] Coriolis force *(advanced)*
- [ ] Air resistance and drag: linear and quadratic drag; terminal velocity
- [ ] Constraint relations

### §5 Work, energy and power

- [ ] Work done by constant and variable forces; work as an integral
- [ ] Kinetic energy; work–energy theorem
- [ ] Potential energy: gravitational, elastic
- [ ] Conservative and non-conservative forces; F = −dU/dx
- [ ] Conservation of mechanical energy
- [ ] Energy diagrams; stable, unstable and neutral equilibrium
- [ ] Power; efficiency
- [ ] Energy forms and transformations; conservation of energy
- [ ] Simple machines: lever, pulley, wheel and axle, mechanical advantage

### §6 Momentum and collisions

- [ ] Linear momentum; Newton's second law as F = dp/dt
- [ ] Impulse; impulse–momentum theorem; force–time graphs
- [ ] Conservation of linear momentum
- [ ] Elastic and inelastic collisions in 1D and 2D; coefficient of restitution
- [ ] Centre of mass of discrete and continuous systems
- [ ] Motion of the centre of mass
- [ ] Variable-mass systems: conveyor belts, chains, rockets (first look at thrust)
- [ ] Recoil of guns; explosions
- [ ] Centre-of-mass frame; reduced mass

### §7 Rotational motion and rigid bodies

- [ ] Rigid bodies; translation vs rotation
- [ ] Angular displacement, velocity and acceleration; rotational kinematics
- [ ] Torque (moment of force); couples
- [ ] Moment of inertia; radius of gyration
- [ ] Parallel and perpendicular axis theorems
- [ ] Moments of inertia of rod, ring, disc, cylinder, sphere
- [ ] Newton's second law for rotation: τ = Iα
- [ ] Rotational kinetic energy; work and power in rotation
- [ ] Angular momentum; conservation of angular momentum
- [ ] Rolling motion without slipping; rolling on inclines
- [ ] Equilibrium of rigid bodies; statics; ladders, beams, toppling
- [ ] Gyroscopes and precession
- [ ] Inertia tensor; principal axes; Euler's equations *(advanced)*

### §8 Gravitation

- [ ] Newton's law of universal gravitation; G
- [ ] Gravitational field and field strength
- [ ] Gravitational potential and potential energy
- [ ] Variation of g with altitude, depth, latitude and Earth's rotation
- [ ] Shell theorem; field of spheres and shells
- [ ] Kepler's three laws
- [ ] Circular orbits: orbital speed, period, energy
- [ ] Escape velocity
- [ ] Geostationary and polar satellites
- [ ] Weightlessness
- [ ] Tides
- [ ] Binary systems and two-body problem
- [ ] Gravitational potential energy of systems

### §9 Oscillations

- [ ] Periodic and oscillatory motion; period, frequency, amplitude, phase
- [ ] Simple harmonic motion: equation, displacement, velocity, acceleration
- [ ] Energy in SHM
- [ ] Spring–mass system; springs combinations
- [ ] Simple pendulum; physical (compound) pendulum; torsional pendulum
- [ ] SHM and uniform circular motion
- [ ] Damped oscillations: under-, critically and over-damped; quality factor
- [ ] Forced oscillations and resonance
- [ ] Coupled oscillators; normal modes
- [ ] Superposition of SHMs; Lissajous figures
- [ ] Non-linear oscillations *(advanced)*

### §10 Waves and sound

- [ ] Mechanical waves; transverse and longitudinal waves
- [ ] Wave terms: wavelength, frequency, speed, amplitude, phase, wave number
- [ ] Wave equation and travelling-wave solutions
- [ ] Speed of waves on a string and in fluids/solids
- [ ] Energy and power transmitted by waves; intensity
- [ ] Superposition principle; interference
- [ ] Reflection and transmission at boundaries
- [ ] Standing waves; nodes and antinodes; harmonics on strings
- [ ] Sound waves: speed of sound (Newton–Laplace), pressure waves
- [ ] Organ pipes: open and closed; end correction
- [ ] Resonance tube experiments
- [ ] Beats
- [ ] Doppler effect for sound
- [ ] Loudness, pitch, timbre; decibels
- [ ] Shock waves and sonic booms; Mach number (first look)
- [ ] Ultrasound, infrasound, acoustics
- [ ] Dispersion; group and phase velocity

### §11 Properties of matter

- [ ] States of matter; intermolecular forces
- [ ] Elasticity: stress, strain, Hooke's law
- [ ] Young's modulus, bulk modulus, shear modulus; Poisson's ratio
- [ ] Stress–strain curve: elastic limit, yield point, ultimate strength, fracture
- [ ] Elastic potential energy
- [ ] Ductile, brittle and plastic materials
- [ ] Surface tension; surface energy; capillarity; angle of contact
- [ ] Excess pressure in drops and bubbles
- [ ] Viscosity; Newton's law of viscosity; Stokes' law; terminal velocity in fluids
- [ ] Density and relative density

### §12 Fluid mechanics (introduction)

- [ ] Pressure; atmospheric, gauge and absolute pressure
- [ ] Pressure variation with depth; hydrostatic paradox
- [ ] Pascal's law; hydraulic machines
- [ ] Archimedes' principle; buoyancy; floatation; metacentre
- [ ] Manometers and barometers
- [ ] Fluid flow: steady, unsteady, laminar, turbulent; streamlines
- [ ] Equation of continuity
- [ ] Bernoulli's equation and applications: Venturi meter, Pitot tube, Torricelli's law, aerofoil lift (first look)
- [ ] Reynolds number
- [ ] Poiseuille's law

### §13 Thermodynamics and heat

- [ ] Temperature; thermal equilibrium; zeroth law
- [ ] Temperature scales: Celsius, Fahrenheit, Kelvin; thermometers
- [ ] Thermal expansion: linear, area, volume; anomalous expansion of water
- [ ] Heat; specific heat capacity; molar heat capacity; calorimetry
- [ ] Latent heat; phase changes; phase diagrams; triple point
- [ ] Heat transfer (first look): conduction, convection, radiation
- [ ] Newton's law of cooling
- [ ] Ideal gas law; Boyle's, Charles's, Gay-Lussac's and Avogadro's laws
- [ ] Internal energy; work done by a gas; p–V diagrams
- [ ] First law of thermodynamics
- [ ] Thermodynamic processes: isothermal, adiabatic, isobaric, isochoric, polytropic
- [ ] Cp, Cv and γ (ratio of specific heats); Mayer's relation
- [ ] Second law: Kelvin–Planck and Clausius statements
- [ ] Heat engines, refrigerators, heat pumps; efficiency and COP
- [ ] Carnot cycle and Carnot theorem
- [ ] Entropy; entropy changes; irreversibility
- [ ] Engine cycles: Otto, Diesel, Brayton, Rankine
- [ ] Enthalpy; free energies (Helmholtz, Gibbs); Maxwell relations *(advanced)*
- [ ] Third law of thermodynamics
- [ ] Real gases: van der Waals equation; critical point

### §14 Kinetic theory and statistical mechanics

- [ ] Assumptions of kinetic theory; pressure of an ideal gas
- [ ] Kinetic interpretation of temperature
- [ ] RMS, average and most probable speeds
- [ ] Maxwell–Boltzmann speed distribution
- [ ] Degrees of freedom; equipartition of energy
- [ ] Mean free path
- [ ] Microstates and macrostates; Boltzmann entropy S = k ln W
- [ ] Boltzmann distribution; partition function *(advanced)*
- [ ] Bose–Einstein and Fermi–Dirac statistics *(advanced)*
- [ ] Blackbody radiation (thermal side): Stefan–Boltzmann law, Wien's law

### §15 Electrostatics

- [ ] Electric charge: quantization, conservation, conductors and insulators, charging by friction, conduction, induction
- [ ] Coulomb's law; superposition
- [ ] Electric field; field lines; field of point charges, dipoles, rods, rings, discs, sheets
- [ ] Electric dipole: dipole moment, torque and energy in a field
- [ ] Electric flux; Gauss's law and its applications
- [ ] Electric potential; potential difference; equipotential surfaces; E = −∇V
- [ ] Potential energy of charge systems
- [ ] Conductors in electrostatic equilibrium; electrostatic shielding
- [ ] Capacitance; parallel-plate, spherical and cylindrical capacitors
- [ ] Capacitors in series and parallel; energy stored; energy density
- [ ] Dielectrics; polarization; dielectric constant
- [ ] Van de Graaff generator
- [ ] Poisson's and Laplace's equations; method of images *(advanced)*
- [ ] Multipole expansion *(advanced)*

### §16 Current electricity and circuits

- [ ] Electric current; drift velocity; current density
- [ ] Ohm's law; resistance; resistivity and its temperature dependence
- [ ] Ohmic and non-ohmic conductors
- [ ] Resistors in series and parallel; colour codes
- [ ] EMF, internal resistance, terminal voltage
- [ ] Electrical power and energy; Joule heating; kWh
- [ ] Kirchhoff's current and voltage laws
- [ ] Wheatstone bridge; meter bridge; potentiometer
- [ ] Ammeters, voltmeters, galvanometers; shunts and multipliers
- [ ] Thévenin's and Norton's theorems; superposition; maximum power transfer
- [ ] RC circuits: charging, discharging, time constant
- [ ] Cells in series and parallel; batteries and their chemistry
- [ ] Household wiring and electrical safety

### §17 Magnetism

- [ ] Magnets; magnetic field lines; Earth's magnetic field
- [ ] Magnetic force on a moving charge: F = qv × B; Lorentz force
- [ ] Motion of charges in magnetic fields: circular and helical paths; cyclotron; velocity selector
- [ ] Force on a current-carrying conductor; force between parallel currents
- [ ] Torque on a current loop; magnetic dipole moment; moving-coil galvanometer
- [ ] Biot–Savart law: field of wire, loop, arc
- [ ] Ampère's circuital law: solenoid, toroid
- [ ] Hall effect
- [ ] Magnetic materials: diamagnetism, paramagnetism, ferromagnetism; hysteresis; Curie temperature
- [ ] Magnetic vector potential *(advanced)*

### §18 Electromagnetic induction and AC

- [ ] Magnetic flux; Faraday's law; Lenz's law
- [ ] Motional EMF
- [ ] Eddy currents and their uses
- [ ] Self and mutual inductance; energy stored in an inductor
- [ ] RL circuits; LC oscillations
- [ ] AC generators; DC motors
- [ ] Alternating current: peak and RMS values
- [ ] AC through R, L, C; reactance; impedance; phasor diagrams
- [ ] LCR series circuit; resonance; quality factor; bandwidth
- [ ] Power in AC circuits; power factor
- [ ] Transformers; power transmission
- [ ] Three-phase power *(optional)*

### §19 Maxwell's equations and electromagnetic waves

- [ ] Displacement current
- [ ] Maxwell's equations in integral and differential form
- [ ] Electromagnetic wave equation; speed of light c = 1/√(μ₀ε₀)
- [ ] Properties of EM waves; energy, intensity, Poynting vector; radiation pressure
- [ ] Electromagnetic spectrum: radio, microwave, infrared, visible, ultraviolet, X-rays, gamma rays
- [ ] Polarization of EM waves
- [ ] EM waves in matter; reflection and refraction at boundaries
- [ ] Waveguides and antennas *(advanced)*
- [ ] Radiation from accelerating charges *(advanced)*

### §20 Optics

- [ ] Nature of light; rays and wavefronts
- [ ] Reflection; plane and spherical mirrors; mirror formula; magnification
- [ ] Refraction; Snell's law; refractive index; apparent depth
- [ ] Total internal reflection; critical angle; optical fibres
- [ ] Refraction at spherical surfaces; thin lenses; lens maker's formula; lens formula; power of a lens
- [ ] Combinations of lenses and mirrors
- [ ] Prisms; dispersion; deviation; rainbows; scattering (blue sky)
- [ ] Optical instruments: eye, defects of vision, microscope, telescope (refracting and reflecting), camera
- [ ] Aberrations: spherical and chromatic
- [ ] Huygens' principle
- [ ] Interference: Young's double-slit experiment; fringe width; thin films; Newton's rings
- [ ] Diffraction: single slit, diffraction grating; resolving power; Rayleigh criterion
- [ ] Polarization: Malus's law; Brewster's angle; polaroids
- [ ] Doppler effect for light; redshift
- [ ] Lasers: stimulated emission, population inversion
- [ ] Holography; Fourier optics *(advanced)*

### §21 Introduction to modern physics

- [ ] Blackbody radiation and Planck's hypothesis
- [ ] Photoelectric effect; work function; Einstein's equation
- [ ] Photons: energy, momentum; Compton effect
- [ ] Wave–particle duality; de Broglie wavelength; Davisson–Germer experiment
- [ ] Heisenberg's uncertainty principle
- [ ] Atomic models: Thomson, Rutherford (alpha scattering), Bohr
- [ ] Hydrogen spectrum: Lyman, Balmer, Paschen series; energy levels
- [ ] X-rays: production, spectra, Moseley's law
- [ ] Nucleus: composition, size, mass defect, binding energy, binding energy per nucleon curve
- [ ] Radioactivity: alpha, beta, gamma decay; decay law; half-life; activity
- [ ] Nuclear fission and fusion; chain reactions; nuclear reactors

### §22 Electronics and semiconductors

- [ ] Energy bands; conductors, insulators, semiconductors
- [ ] Intrinsic and extrinsic semiconductors; n-type and p-type; doping
- [ ] p–n junction diode; forward and reverse bias; I–V characteristics
- [ ] Rectifiers: half-wave, full-wave, bridge; filters
- [ ] Zener diode; LEDs; photodiodes; solar cells
- [ ] Bipolar junction transistors; transistor as amplifier and switch
- [ ] MOSFETs
- [ ] Logic gates and digital circuits
- [ ] Operational amplifiers
- [ ] Sensors and microcontrollers (Arduino, Raspberry Pi)
- [ ] Communication systems: modulation (AM, FM), bandwidth, antennas

### §23 Analytical mechanics

- [ ] Generalized coordinates; degrees of freedom; constraints (holonomic, non-holonomic)
- [ ] D'Alembert's principle; virtual work
- [ ] Lagrangian L = T − V; Euler–Lagrange equations
- [ ] Principle of least action (Hamilton's principle)
- [ ] Cyclic coordinates; conserved quantities; Noether's theorem
- [ ] Central-force motion; effective potential; orbits from the Lagrangian
- [ ] Small oscillations; normal modes
- [ ] Rigid-body dynamics; Euler angles; spinning tops
- [ ] Hamiltonian mechanics; Legendre transform; Hamilton's equations
- [ ] Phase space; Liouville's theorem
- [ ] Poisson brackets; canonical transformations *(advanced)*
- [ ] Hamilton–Jacobi equation *(advanced)*
- [ ] Chaos in mechanical systems *(advanced)*

### §24 Special relativity

- [ ] Postulates of special relativity; Michelson–Morley experiment
- [ ] Lorentz transformations
- [ ] Relativity of simultaneity; time dilation; length contraction
- [ ] Twin paradox and other paradoxes
- [ ] Relativistic velocity addition
- [ ] Spacetime diagrams; Minkowski spacetime; invariant interval
- [ ] Four-vectors; proper time
- [ ] Relativistic momentum and energy; E = mc²; E² = (pc)² + (mc²)²
- [ ] Relativistic Doppler effect
- [ ] Relativistic collisions and particle decays
- [ ] Relativistic rocket equation *(advanced)*

### §25 Quantum mechanics

- [ ] Wavefunction and its probabilistic interpretation; normalization
- [ ] Schrödinger equation (time-dependent and time-independent)
- [ ] Operators, observables, expectation values
- [ ] Particle in a box (infinite and finite wells)
- [ ] Quantum tunnelling; step and barrier potentials
- [ ] Quantum harmonic oscillator; ladder operators
- [ ] Postulates of QM; Hilbert space; Dirac notation
- [ ] Commutators; uncertainty relations
- [ ] Angular momentum; spherical harmonics
- [ ] Hydrogen atom solution; quantum numbers
- [ ] Spin; Stern–Gerlach experiment; Pauli matrices
- [ ] Identical particles; Pauli exclusion principle; atomic structure and the periodic table
- [ ] Perturbation theory (time-independent and time-dependent); Fermi's golden rule
- [ ] Variational principle; WKB approximation
- [ ] Scattering theory *(advanced)*
- [ ] Entanglement; Bell's theorem; quantum computing basics
- [ ] Interpretations of QM
- [ ] Relativistic QM; Dirac equation; quantum field theory overview *(advanced)*

### §26 Nuclear and particle physics

- [ ] Nuclear forces; nuclear models (liquid drop, shell)
- [ ] Semi-empirical mass formula
- [ ] Decay modes in depth; Q-values; decay chains
- [ ] Nuclear reactions; cross sections
- [ ] Fission reactors: moderators, control rods, criticality
- [ ] Fusion: Lawson criterion, tokamaks, inertial confinement
- [ ] Radiation detection and dosimetry; radiation safety
- [ ] Elementary particles: quarks, leptons, bosons
- [ ] Standard Model; fundamental interactions; Higgs boson
- [ ] Conservation laws and symmetries in particle physics
- [ ] Particle accelerators and detectors
- [ ] Neutrinos; antimatter

### §27 Condensed matter physics (overview)

- [ ] Crystal structures; lattices; unit cells; Miller indices
- [ ] X-ray diffraction; Bragg's law
- [ ] Phonons; heat capacity of solids (Einstein, Debye models)
- [ ] Free-electron model; band theory
- [ ] Superconductivity
- [ ] Magnetism in solids
- [ ] Materials for aerospace: metals, alloys, ceramics, composites (link to §36)

### §28 Fluid dynamics and aerodynamics

- [ ] Continuum hypothesis; fluid properties; Newtonian vs non-Newtonian fluids
- [ ] Eulerian vs Lagrangian description; material derivative
- [ ] Conservation laws in integral and differential form: mass, momentum, energy
- [ ] Euler equations; Navier–Stokes equations
- [ ] Vorticity; circulation; Kelvin's theorem
- [ ] Potential flow: sources, sinks, doublets, vortices; flow over a cylinder
- [ ] Kutta–Joukowski theorem; Kutta condition
- [ ] Boundary layers: laminar and turbulent; displacement and momentum thickness; separation
- [ ] Turbulence: Reynolds averaging, turbulence models (k–ε, k–ω) *(advanced)*
- [ ] Dimensionless numbers: Reynolds, Mach, Prandtl, Froude, Strouhal, Knudsen
- [ ] Airfoils: nomenclature, NACA series, lift, drag, moment coefficients; angle of attack; stall
- [ ] Thin airfoil theory; finite wing theory; induced drag; aspect ratio
- [ ] Drag types: skin friction, pressure (form), wave, induced, base drag
- [ ] Aerodynamics of rockets: drag coefficient vs Mach, centre of pressure, stability margin (CP behind CG), fins
- [ ] Atmosphere: International Standard Atmosphere; density and pressure vs altitude; scale height
- [ ] Wind tunnels and experimental aerodynamics
- [ ] Computational fluid dynamics (CFD) basics: meshing, solvers, validation

### §29 Compressible flow and gas dynamics

- [ ] Speed of sound in gases; Mach number; subsonic, transonic, supersonic, hypersonic regimes
- [ ] Stagnation (total) properties: temperature, pressure, density
- [ ] Isentropic flow relations
- [ ] Quasi-1D flow; area–Mach number relation
- [ ] Converging and converging–diverging (de Laval) nozzles; choked flow; throat
- [ ] Nozzle operating conditions: under-expanded, over-expanded, ideally expanded; flow separation
- [ ] Normal shock waves; Rankine–Hugoniot relations
- [ ] Oblique shocks; θ–β–M relation; detached bow shocks
- [ ] Prandtl–Meyer expansion fans
- [ ] Fanno flow (friction) and Rayleigh flow (heat addition)
- [ ] Method of characteristics for nozzle design *(advanced)*
- [ ] Hypersonic flow: high-temperature effects, real-gas effects, dissociation, ionization *(advanced)*
- [ ] Rarefied gas dynamics *(advanced)*

### §30 Heat transfer

- [ ] Conduction: Fourier's law; thermal conductivity; plane walls, cylinders, spheres; thermal resistance
- [ ] Transient conduction; lumped capacitance; Biot number
- [ ] Convection: Newton's law of cooling; heat transfer coefficient; Nusselt number; forced and natural convection
- [ ] Radiation: emissivity, absorptivity; Stefan–Boltzmann; view factors; grey bodies
- [ ] Heat exchangers
- [ ] Rocket thermal management: regenerative cooling, film cooling, ablative cooling, radiation cooling
- [ ] Bartz equation for nozzle heat flux *(advanced)*
- [ ] Thermal protection systems: ablators, tiles, heat shields
- [ ] Spacecraft thermal control: radiators, MLI blankets, heat pipes
- [ ] Cryogenics and propellant boil-off

### §31 Combustion and propellant chemistry

- [ ] Chemical reactions; stoichiometry; oxidizer-to-fuel (O/F) ratio
- [ ] Enthalpy of formation; heat of combustion; adiabatic flame temperature
- [ ] Chemical equilibrium; dissociation at high temperature
- [ ] Combustion products and their molecular weight; why low molecular weight helps exhaust speed
- [ ] Ignition, flame propagation, deflagration vs detonation
- [ ] Liquid propellant families (concepts): cryogenic (LOX/LH₂, LOX/methane), LOX/kerosene (RP-1), storable and hypergolic propellants, monopropellants
- [ ] Solid propellant concepts: composite and double-base; burn rate law (Saint Robert's law)
- [ ] Propellant properties: density, specific impulse, storability, toxicity, handling safety
- [ ] Combustion instability (acoustic modes, chugging) *(advanced)*
- [ ] Chemical equilibrium codes: NASA CEA, RPA

### §32 Rocket propulsion fundamentals

- [ ] Newton's third law and conservation of momentum applied to rockets
- [ ] Thrust equation: momentum thrust + pressure thrust
- [ ] Effective exhaust velocity
- [ ] Specific impulse (Isp) and its units
- [ ] Tsiolkovsky rocket equation: Δv = v\_e ln(m₀/m\_f)
- [ ] Mass ratio; propellant mass fraction; structural coefficient
- [ ] Thrust-to-weight ratio
- [ ] Total impulse; impulse classes of model rocket motors
- [ ] Characteristic velocity (c\*) and thrust coefficient (C\_F)
- [ ] Ideal rocket assumptions; nozzle expansion ratio; altitude compensation
- [ ] Gravity losses, drag losses, steering losses
- [ ] Staging: serial and parallel staging; why staging improves Δv; optimal staging
- [ ] Delta-v budgets
- [ ] History of rocketry: Tsiolkovsky, Goddard, Oberth, von Braun, Korolev; V-2, Saturn V, Space Shuttle, reusable boosters

### §33 Rocket engine types

- [ ] Solid rocket motors: grain geometry, burn profiles, case, nozzle, thrust–time curves
- [ ] Liquid rocket engines: injectors, combustion chamber, nozzle, cooling
- [ ] Engine power cycles: pressure-fed, gas generator, staged combustion (oxidizer-rich, fuel-rich), full-flow staged combustion, expander, electric pump-fed
- [ ] Turbopumps: pumps, turbines, cavitation, NPSH
- [ ] Hybrid rockets
- [ ] Throttling and restart; engine gimballing
- [ ] Aerospike and other altitude-compensating nozzles
- [ ] Cold gas thrusters; monopropellant thrusters
- [ ] Electric propulsion: resistojets, arcjets, gridded ion thrusters, Hall-effect thrusters, MPD thrusters, VASIMR
- [ ] Nuclear thermal and nuclear electric propulsion
- [ ] Air-breathing and combined cycles: ramjet, scramjet, rocket-based combined cycle
- [ ] Advanced concepts: solar sails, laser propulsion, fusion propulsion
- [ ] Engine testing: test stands, instrumentation, hot-fire tests

### §34 Orbital mechanics (astrodynamics)

- [ ] Two-body problem; reduced to one-body; specific angular momentum
- [ ] Conic-section orbits: circle, ellipse, parabola, hyperbola
- [ ] Vis-viva equation; specific orbital energy
- [ ] Orbital elements: semi-major axis, eccentricity, inclination, RAAN, argument of periapsis, true anomaly
- [ ] Periapsis/apoapsis; perigee/apogee
- [ ] Kepler's equation; mean, eccentric and true anomaly; solving Kepler's equation numerically
- [ ] Coordinate frames: ECI, ECEF, perifocal; state vectors ↔ orbital elements
- [ ] Orbit types: LEO, MEO, GEO, HEO, Molniya, sun-synchronous, polar, Lagrange-point halo orbits
- [ ] Orbital manoeuvres: Hohmann transfer, bi-elliptic transfer, plane changes, combined manoeuvres, phasing
- [ ] Rendezvous and docking; Clohessy–Wiltshire equations
- [ ] Launch windows; launch azimuth; Earth's rotation benefit
- [ ] Orbital perturbations: J2 (Earth oblateness), atmospheric drag, solar radiation pressure, third-body effects
- [ ] Orbit decay and lifetime
- [ ] Interplanetary trajectories: patched conics, sphere of influence, hyperbolic excess speed (v∞), C3
- [ ] Gravity assists (slingshots)
- [ ] Lambert's problem; porkchop plots
- [ ] Three-body problem; Lagrange points; Jacobi constant
- [ ] Low-thrust trajectories *(advanced)*
- [ ] Orbit determination: tracking, Gauss method, Kalman filtering *(advanced)*

### §35 Flight dynamics, guidance, navigation and control (GNC)

- [ ] Equations of motion for a rocket in flight; 3-DOF and 6-DOF models
- [ ] Coordinate frames: body, inertial, local horizontal; Euler angles; quaternions
- [ ] Ascent trajectories: vertical rise, pitch-over, gravity turn
- [ ] Max-Q (maximum dynamic pressure)
- [ ] Static and dynamic stability of rockets
- [ ] Thrust vector control: gimballed engines, vanes, fluid injection; reaction control systems
- [ ] Control theory: transfer functions, feedback, block diagrams, PID control
- [ ] Stability analysis: Bode plots, root locus, Nyquist; state-space methods; LQR *(advanced)*
- [ ] Navigation sensors: IMUs, accelerometers, gyroscopes, GPS/GNSS, star trackers, sun sensors, magnetometers
- [ ] Sensor fusion; Kalman and extended Kalman filters
- [ ] Guidance laws: open-loop, closed-loop, powered explicit guidance
- [ ] Attitude dynamics and control of spacecraft: reaction wheels, control moment gyros, magnetorquers
- [ ] Propellant slosh and structural bending effects
- [ ] Powered descent and propulsive landing; trajectory optimization (convex optimization) *(advanced)*
- [ ] Flight software and avionics; redundancy; fault tolerance

### §36 Structures and materials

- [ ] Statics review; stress and strain in 3D
- [ ] Axial loading, bending, torsion, shear of beams and shafts
- [ ] Thin-walled pressure vessels: hoop and longitudinal stress
- [ ] Buckling: Euler column buckling; shell buckling
- [ ] Loads on launch vehicles: thrust, aerodynamic, inertial, acoustic, vibration
- [ ] Factors of safety; margins of safety
- [ ] Fatigue and fracture mechanics
- [ ] Vibration: modes, natural frequencies, random vibration; pogo oscillation
- [ ] Finite element analysis (FEA) basics
- [ ] Aerospace materials: aluminium alloys (Al-Li), titanium, stainless steel, nickel superalloys (Inconel), copper alloys, carbon-fibre composites
- [ ] High-temperature materials: refractory metals, ceramics, carbon–carbon
- [ ] Manufacturing: welding, machining, 3D printing (additive manufacturing), composite layup
- [ ] Tank design: monocoque, isogrid, common bulkheads; pressurant systems

### §37 Launch vehicle, spacecraft and mission design

- [ ] Systems engineering: requirements, trade studies, design reviews, V-model
- [ ] Launch vehicle sizing: payload fraction, stage mass estimation
- [ ] Launch sites, range safety, flight termination systems
- [ ] Reusability: booster recovery, propulsive landing, refurbishment
- [ ] Spacecraft subsystems: power (solar arrays, batteries, RTGs), communications (link budgets, antennas), thermal, propulsion, ADCS, command and data handling, structures
- [ ] Space environment: vacuum, radiation, Van Allen belts, atomic oxygen, micrometeoroids, debris
- [ ] Atmospheric entry and re-entry: entry corridor, ballistic coefficient, deceleration loads, heating, blackout
- [ ] Entry, descent and landing (EDL): parachutes, retro-propulsion, airbags, sky-crane
- [ ] Human spaceflight: life support, g-loads, crew safety, abort systems
- [ ] Mission design: objectives, Δv budget, mass budget, power budget, timeline
- [ ] Reliability and failure analysis: FMEA, fault trees
- [ ] Ground systems and mission operations
- [ ] Space law and regulations; orbital debris mitigation
- [ ] Case studies: Apollo, Space Shuttle, Falcon 9, Starship, ISRO's PSLV, GSLV, Chandrayaan and Mangalyaan
- [ ] Model and amateur rocketry: safety codes, certified motors, clubs and certification levels

### §38 General relativity, astrophysics and cosmology

- [ ] Equivalence principle
- [ ] Curved spacetime; metric tensor; geodesics
- [ ] Einstein field equations (overview)
- [ ] Schwarzschild solution; black holes; event horizon
- [ ] Gravitational time dilation; GPS relativistic corrections
- [ ] Gravitational lensing; gravitational waves
- [ ] Stellar structure and evolution; HR diagram
- [ ] White dwarfs, neutron stars, supernovae
- [ ] Galaxies; dark matter; dark energy
- [ ] Big Bang cosmology; Hubble's law; cosmic microwave background
- [ ] Exoplanets and astrobiology
- [ ] Observational astronomy: telescopes, spectroscopy, space telescopes

### §39 Computational physics and engineering tools

- [ ] Python for physics: NumPy, SciPy, Matplotlib, SymPy
- [ ] Numerical ODE solvers for trajectories (RK4, `scipy.integrate.solve_ivp`)
- [ ] Monte Carlo simulations
- [ ] MATLAB / Simulink for control systems
- [ ] CAD: SolidWorks, Fusion 360, CATIA
- [ ] FEA: ANSYS, Abaqus; CFD: ANSYS Fluent, OpenFOAM
- [ ] Rocket tools: OpenRocket, RocketPy, NASA CEA, RPA (Rocket Propulsion Analysis)
- [ ] Astrodynamics tools: GMAT, STK, poliastro, Orekit
- [ ] Kerbal Space Program as an intuition builder
- [ ] Data acquisition and lab instrumentation

## A–Z quick index

Look up any term here; the § number points to its section in the Complete topic index.

| Letter | Terms (§ section) |
| --- | --- |
| A | ablative cooling §30, AC circuits §18, aerospike §33, airfoil §28, Ampère's law §17, angular momentum §7, Archimedes' principle §12, atmosphere model §28, attitude control §35 |
| B | Bernoulli's equation §12, beats §10, Biot–Savart law §17, blackbody radiation §14 §21, black holes §38, Bohr model §21, boundary layer §28, buckling §36, buoyancy §12 |
| C | c\* (characteristic velocity) §32, capacitance §15, Carnot cycle §13, centre of mass §6, centre of pressure §28, CFD §28 §39, choked flow §29, circular motion §3 §4, collisions §6, combustion §31, compressible flow §29, Coriolis force §4, Coulomb's law §15 |
| D | de Broglie wavelength §21, de Laval nozzle §29, delta-v §32, diffraction §20, dimensional analysis §2, Doppler effect §10 §20, drag §4 §28 |
| E | E = mc² §24, electric field §15, electric propulsion §33, electromagnetic induction §18, electromagnetic waves §19, entropy §13, entry and re-entry §37, equipartition §14, escape velocity §8, Euler–Lagrange equations §23, exhaust velocity §32 |
| F | Faraday's law §18, FEA §36 §39, first law of thermodynamics §13, fission §21 §26, free-body diagram §4, friction §4, fusion §21 §26 |
| G | gas generator cycle §33, Gauss's law §15, general relativity §38, gimbal §33 §35, GNC §35, gravitation §8, gravity assist §34, gravity turn §35, gyroscope §7 §35 |
| H | half-life §21, Hall effect §17, Hall-effect thruster §33, Hamiltonian §23, harmonic oscillator §9 §25, heat shield §30 §37, heat transfer §30, Heisenberg uncertainty §21 §25, Hohmann transfer §34, Hooke's law §4 §11, hybrid rocket §33, hypersonic flow §29 |
| I | ideal gas law §13, IMU §35, impulse §6 §32, inductance §18, interference §20, ion thruster §33, isentropic flow §29 |
| J | J2 perturbation §34, Joule heating §16 |
| K | Kalman filter §34 §35, Kepler's laws §8, Kepler's equation §34, kinematics §3, kinetic energy §5, kinetic theory §14, Kirchhoff's laws §16 |
| L | Lagrange points §34, Lagrangian §23, Lambert's problem §34, lasers §20, Lenz's law §18, lenses §20, lift §28, Lorentz force §17, Lorentz transformations §24 |
| M | Mach number §29, magnetic field §17, mass ratio §32, Max-Q §35, Maxwell's equations §19, Maxwell–Boltzmann §14, moment of inertia §7, momentum §6 |
| N | Navier–Stokes §28, Newton's laws §4, Noether's theorem §23, normal shock §29, nozzle expansion §29 §32, nuclear propulsion §33 |
| O | oblique shock §29, Ohm's law §16, optics §20, orbital elements §34, orbital mechanics §34, oscillations §9 |
| P | Pascal's law §12, pendulum §9, photoelectric effect §21, PID control §35, plane change §34, polarization §19 §20, potential energy §5, power §5, Prandtl–Meyer expansion §29, pressure vessels §36, projectile motion §3, propellants §31 |
| Q | quantum mechanics §25, quaternions §35 |
| R | radioactivity §21, reaction wheels §35, re-entry §37, refraction §20, regenerative cooling §30, relativity §24 §38, resonance §9 §18, Reynolds number §12 §28, rocket equation §32, rolling motion §7 |
| S | Schrödinger equation §25, semiconductors §22, SHM §9, SI units §2, solid rocket motor §33, sound §10, specific impulse §32, sphere of influence §34, staged combustion §33, staging §32, Standard Model §26, stress and strain §11 §36, surface tension §11 |
| T | thermodynamics §13, thrust §32, thrust vector control §35, thrust-to-weight §32, time dilation §24, torque §7, transformers §18, Tsiolkovsky §32, turbopumps §33 |
| U | uncertainty principle §21, units §2 |
| V | vectors §1, vibration §36, viscosity §11, vis-viva equation §34 |
| W | wave equation §10, wave–particle duality §21, waves §10, work §5, work–energy theorem §5 |
| X | X-rays §21 |
| Y | Young's double slit §20, Young's modulus §11 |
| Z | zeroth law §13, Zener diode §22 |

## Projects and resources

Pair every phase with a hands-on project. Hardware rocketry should always be done with a model-rocketry club, using certified commercial motors and the club's safety code.

| Level | Books | Courses and practice |
| --- | --- | --- |
| School (§1–§22) | NCERT Physics (Classes 11–12), H.C. Verma *Concepts of Physics*, Resnick, Halliday & Walker *Fundamentals of Physics*, I.E. Irodov *Problems in General Physics* | Khan Academy, PhET simulations, Walter Lewin's MIT 8.01/8.02 lectures |
| University core (§13–§27) | Kleppner & Kolenkow *An Introduction to Mechanics*, Purcell & Morin *Electricity and Magnetism*, Griffiths *Introduction to Electrodynamics* and *Introduction to Quantum Mechanics*, Taylor *Classical Mechanics*, Schroeder *An Introduction to Thermal Physics*, Feynman *Lectures on Physics* (free online) | MIT OpenCourseWare physics courses |
| Aerospace foundations (§28–§31) | Anderson *Fundamentals of Aerodynamics* and *Modern Compressible Flow*, Incropera *Fundamentals of Heat and Mass Transfer*, Turns *An Introduction to Combustion* | MIT OCW 16.100 (Aerodynamics), NASA Glenn *Beginner's Guide to Rockets* and *Beginner's Guide to Aeronautics* |
| Rocket science (§32–§37) | Sutton & Biblarz *Rocket Propulsion Elements*, Curtis *Orbital Mechanics for Engineering Students*, Bate, Mueller & White *Fundamentals of Astrodynamics*, Wertz & Larson *Space Mission Analysis and Design*, Huzel & Huang *Modern Engineering for Design of Liquid-Propellant Rocket Engines*, Clark *Ignition!* (history) | MIT OCW 16.512 (Rocket Propulsion), 16.346 (Astrodynamics); ISRO IIRS / IIST online courses; OpenRocket and RocketPy simulations |
| Beyond (§38–§39) | Carroll *Spacetime and Geometry*, Hartle *Gravity*, Carroll & Ostlie *An Introduction to Modern Astrophysics* | Research papers on arXiv and the NASA Technical Reports Server |

Project ladder: projectile simulator with drag → water rocket → model rocket flight simulated in OpenRocket and flown with a club → nozzle design calculator → 2-stage launch-vehicle sizing tool → orbit propagator with J2 → Hohmann and interplanetary transfer planner → 6-DOF ascent simulation with a PID-controlled gimbal.
