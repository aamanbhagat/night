# Machine Learning Mastery: Zero to Advanced Roadmap & Complete Topic Index

Machine learning (ML) is the science of making computers learn patterns from data instead of following hand-written rules. This doc has a phased roadmap, a complete numbered topic index with checkboxes (small topics included), an A–Z quick index and a resource list.

## How to use this roadmap

From zero, plan on about 3 years at 1–2 hours a day; if you already know Python and school maths, about 12–18 months. ML stands on two foundations, **Python** and **maths**, so build those first. This doc works alongside the Python Mastery and Mathematics Mastery roadmaps.

- **Roadmap** (next section) gives the order, the time per phase, a project and a checkpoint for each phase.
- **Complete topic index** lists every topic in numbered sections you can tick off.
- **A–Z quick index** points each term to its section.

Study method that works:

1. Understand the idea with a picture and a tiny example before the formula.
2. Do the maths by hand once on a small dataset.
3. Code the algorithm from scratch in NumPy, then use the library version.
4. Always compare with a simple baseline and check results on data the model has not seen.
5. Keep an experiment log: what you tried, the score and what you learned.
6. Build projects on real, messy data and explain them in your own words.

Topics marked *(advanced)* can be skipped on a first pass.

## Roadmap

Each phase ends with a project and a checkpoint. Section numbers (§1, §2 …) point to the Complete topic index. Months are counted from zero; phases can overlap.

### Phase 0 — The big picture (month 1)

- Learn: what AI, ML and deep learning are, what they can and cannot do. Index §1.
- Project: train an image or sound classifier with Google’s Teachable Machine (no code) and try to fool it.
- Checkpoint: explain training data, model, prediction and bias in your own words.

### Phase 1 — Python and data tools (months 2–6)

- Learn: Python basics through OOP, then NumPy, pandas, plotting and notebooks. Index §2–§5.
- Project: explore a dataset (cricket scores, weather, movies) and tell its story with charts.
- Checkpoint: load, clean, filter, group and plot a CSV without looking things up.

### Phase 2 — Maths for ML (months 3–18, alongside Phases 1 and 3)

- Learn: school algebra and functions, then linear algebra, calculus, probability, statistics and optimization. Index §6–§10.
- Project: code gradient descent from scratch to fit a straight line.
- Checkpoint: multiply matrices, take partial derivatives and apply Bayes’ theorem by hand.

### Phase 3 — First models (months 19–21)

- Learn: data preparation, features, train/test splits, linear and logistic regression, metrics. Index §11–§15, §21.
- Project: predict house prices; classify spam messages.
- Checkpoint: explain overfitting and data leakage, and how to detect both.

### Phase 4 — Classical machine learning (months 22–25)

- Learn: KNN, naive Bayes, SVM, trees, ensembles, clustering, dimensionality reduction, tuning. Index §16–§22.
- Project: a Kaggle beginner competition with a full pipeline; customer segmentation.
- Checkpoint: choose a model and metric for a new problem and justify both.

### Phase 5 — Deep learning (months 26–30)

- Learn: neural networks, backpropagation, training techniques, PyTorch, CNNs, sequence models. Index §23–§27.
- Project: backpropagation from scratch; a digit recogniser; an image classifier with transfer learning.
- Checkpoint: write a PyTorch training loop from memory and diagnose a model that is not learning.

### Phase 6 — Modern AI (months 31–34)

- Learn: NLP, transformers, large language models, building with LLMs, generative models, reinforcement learning. Index §28–§33.
- Project: build a tiny GPT on a small text; a question-answering app over your own notes (RAG).
- Checkpoint: explain attention, tokens, fine-tuning and retrieval.

### Phase 7 — Production and specialization (month 35 onward)

- Learn: MLOps, deployment, efficiency, responsible AI, then one specialization. Index §34–§41.
- Tracks: computer vision, NLP and LLMs, reinforcement learning and robotics, data science, ML engineering, research.
- Project: a deployed, monitored model with a public demo and write-up.
- Checkpoint: reproduce the main result of a research paper.

## Complete topic index

This index covers 41 areas. Tick each box once you can explain and use the topic without help.

### §1 What machine learning is

- [ ] AI vs ML vs deep learning vs data science
- [ ] History: perceptron, AI winters, backpropagation, ImageNet 2012, transformers 2017, the LLM era
- [ ] Rules-based programming vs learning from data
- [ ] Types: supervised, unsupervised, semi-supervised, self-supervised, reinforcement learning
- [ ] Tasks: regression, classification, clustering, ranking, recommendation, generation
- [ ] Vocabulary: dataset, sample, feature, label, model, parameter, hyperparameter, training, inference, prediction
- [ ] The ML workflow: problem → data → features → model → evaluation → deployment → monitoring
- [ ] When not to use ML
- [ ] Real applications: search, spam filters, maps, medicine, finance, self-driving, chatbots

### §2 Python for ML

- [ ] Core Python: types, loops, functions, data structures, OOP, files, errors
- [ ] Comprehensions, generators, decorators
- [ ] Virtual environments, pip, conda, uv
- [ ] Jupyter Notebook, JupyterLab, Google Colab, Kaggle notebooks
- [ ] Git and GitHub
- [ ] Command line basics
- [ ] SQL: SELECT, WHERE, GROUP BY, JOIN, window functions
- [ ] Type hints, testing with pytest, logging
- [ ] Data structures and algorithms basics; Big-O

### §3 NumPy

- [ ] Arrays, dtypes, shape, dimensions, axes
- [ ] Creating arrays: `zeros`, `ones`, `arange`, `linspace`, random generators and seeds
- [ ] Indexing, slicing, boolean masks, fancy indexing
- [ ] Reshape, transpose, stack, concatenate, split
- [ ] Broadcasting
- [ ] Vectorization instead of loops
- [ ] Aggregations along axes; `argmax`, `argsort`, `where`
- [ ] Matrix multiplication and `linalg`
- [ ] Views vs copies
- [ ] Numerical precision, overflow, NaN handling

### §4 pandas and data handling

- [ ] Series and DataFrame
- [ ] Reading CSV, Excel, JSON, Parquet and SQL
- [ ] Inspecting: `head`, `info`, `describe`, `value_counts`
- [ ] Selecting with `loc` and `iloc`; filtering and sorting
- [ ] Missing values and duplicates
- [ ] `groupby`, aggregation, pivot tables, melt
- [ ] Merge, join, concat
- [ ] String, categorical and datetime columns
- [ ] `apply` vs vectorized operations
- [ ] Large data: chunks, Polars, DuckDB, Dask, Spark

### §5 Visualization and exploratory data analysis

- [ ] Matplotlib: figures, axes, subplots, labels, legends
- [ ] Seaborn and Plotly
- [ ] Line, bar, scatter, histogram, box, violin, heatmap, pair plots
- [ ] Distributions, skew and outliers
- [ ] Correlation matrices; correlation vs causation
- [ ] Class imbalance checks
- [ ] Choosing the right chart; misleading charts
- [ ] Dashboards with Streamlit or Gradio

### §6 Linear algebra

- [ ] Scalars, vectors, matrices, tensors
- [ ] Vector addition, dot product, angles and cosine similarity
- [ ] Norms: L1, L2, infinity; distances
- [ ] Matrix multiplication, transpose, identity, inverse
- [ ] Systems of linear equations
- [ ] Linear independence, span, basis, rank
- [ ] Linear transformations and projections
- [ ] Determinant and trace
- [ ] Eigenvalues and eigenvectors
- [ ] Positive definite matrices
- [ ] Singular value decomposition (SVD)
- [ ] Low-rank approximation

### §7 Calculus

- [ ] Functions and graphs; exponentials and logarithms
- [ ] Limits and derivatives
- [ ] Power, product, quotient and chain rules
- [ ] Partial derivatives and gradients
- [ ] Jacobian and Hessian
- [ ] Matrix calculus basics
- [ ] Taylor series approximation
- [ ] Integrals for probability
- [ ] Computational graphs and automatic differentiation

### §8 Probability

- [ ] Sample spaces, events, rules of probability
- [ ] Conditional probability, independence, Bayes’ theorem
- [ ] Random variables; PMF, PDF, CDF
- [ ] Expectation, variance, covariance
- [ ] Distributions: Bernoulli, binomial, categorical, multinomial, Poisson, uniform, normal, multivariate normal, exponential, beta, Dirichlet
- [ ] Joint, marginal and conditional distributions
- [ ] Law of large numbers and central limit theorem
- [ ] Sampling methods; Monte Carlo
- [ ] Markov chains
- [ ] Information theory: entropy, cross-entropy, KL divergence, mutual information

### §9 Statistics

- [ ] Mean, median, mode, variance, standard deviation, quantiles
- [ ] Population vs sample; sampling bias
- [ ] Estimators, bias and variance
- [ ] Maximum likelihood estimation (MLE)
- [ ] Maximum a posteriori (MAP) estimation
- [ ] Confidence intervals
- [ ] Hypothesis tests, p-values, type I and II errors
- [ ] t-test, chi-square test, ANOVA
- [ ] Bootstrap
- [ ] A/B testing
- [ ] Simpson’s paradox

### §10 Optimization

- [ ] Loss and cost functions
- [ ] Convex vs non-convex functions; local and global minima; saddle points
- [ ] Gradient descent: batch, stochastic, mini-batch
- [ ] Learning rate and convergence
- [ ] Momentum, Nesterov, AdaGrad, RMSProp, Adam, AdamW
- [ ] Newton and quasi-Newton methods
- [ ] Constrained optimization and Lagrange multipliers
- [ ] Coordinate descent
- [ ] Regularized objectives

### §11 Data collection, cleaning and preprocessing

- [ ] Data sources: files, databases, APIs, web scraping, surveys, sensors
- [ ] Public datasets: Kaggle, UCI, Hugging Face, government open data
- [ ] Data licences, consent and privacy
- [ ] Labelling and annotation; label noise
- [ ] Missing data: types and imputation
- [ ] Outlier detection and handling
- [ ] Duplicates and inconsistent values
- [ ] Scaling: standardization, min-max, robust scaling
- [ ] Encoding: one-hot, ordinal, target, hashing
- [ ] Log and power transforms
- [ ] Train, validation and test splits; stratified, group and time-based splits
- [ ] Data leakage
- [ ] Imbalanced data: class weights, oversampling, undersampling, SMOTE
- [ ] Data augmentation
- [ ] scikit-learn `Pipeline` and `ColumnTransformer`

### §12 Feature engineering and selection

- [ ] Domain-driven features
- [ ] Interaction and polynomial features
- [ ] Binning
- [ ] Date, time and cyclical features
- [ ] Text features: bag of words, n-grams, TF-IDF
- [ ] Aggregation and lag features
- [ ] Feature selection: filter, wrapper, embedded methods
- [ ] Mutual information, recursive feature elimination, L1 selection
- [ ] Multicollinearity and VIF
- [ ] Permutation importance

### §13 ML fundamentals

- [ ] Hypothesis space and inductive bias
- [ ] Empirical risk minimization
- [ ] Generalization
- [ ] Underfitting and overfitting
- [ ] Bias–variance trade-off
- [ ] Regularization: L1, L2, elastic net
- [ ] Learning curves and validation curves
- [ ] Baseline models
- [ ] Parametric vs non-parametric models
- [ ] Generative vs discriminative models
- [ ] Curse of dimensionality
- [ ] No free lunch theorem
- [ ] Online vs batch learning

### §14 Regression

- [ ] Simple and multiple linear regression
- [ ] Least squares and the normal equation
- [ ] Gradient descent for regression
- [ ] Assumptions and residual analysis
- [ ] Polynomial regression
- [ ] Ridge, lasso, elastic net
- [ ] Robust regression: Huber, RANSAC
- [ ] Quantile regression
- [ ] Generalized linear models: Poisson, gamma
- [ ] Bayesian linear regression *(advanced)*
- [ ] Gaussian processes *(advanced)*

### §15 Logistic regression and linear classifiers

- [ ] Sigmoid and decision boundary
- [ ] Log loss (binary cross-entropy)
- [ ] Odds and log-odds; interpreting coefficients
- [ ] Softmax and multiclass classification
- [ ] One-vs-rest and one-vs-one
- [ ] Multilabel classification
- [ ] Perceptron
- [ ] Linear and quadratic discriminant analysis

### §16 KNN, naive Bayes and SVM

- [ ] K-nearest neighbours: choosing k, distance metrics, scaling
- [ ] KD-trees and approximate nearest neighbours
- [ ] Naive Bayes: Gaussian, multinomial, Bernoulli; Laplace smoothing
- [ ] Support vector machines: margin, support vectors, hinge loss
- [ ] Soft margin and the C parameter
- [ ] Kernel trick: polynomial and RBF kernels
- [ ] Support vector regression
- [ ] Dual formulation *(advanced)*

### §17 Decision trees and ensembles

- [ ] Decision trees: entropy, Gini, information gain
- [ ] Regression trees; pruning; depth control
- [ ] Bagging and random forests; out-of-bag error
- [ ] Extra trees
- [ ] Boosting: AdaBoost, gradient boosting
- [ ] XGBoost, LightGBM, CatBoost
- [ ] Voting, stacking, blending
- [ ] Feature importance and its pitfalls

### §18 Clustering

- [ ] K-means and k-means++
- [ ] Elbow method and silhouette score
- [ ] Mini-batch k-means, k-medoids
- [ ] Hierarchical clustering and dendrograms
- [ ] DBSCAN and HDBSCAN
- [ ] Gaussian mixture models and expectation–maximization
- [ ] Spectral clustering
- [ ] Mean shift
- [ ] Cluster evaluation and interpretation

### §19 Dimensionality reduction

- [ ] Principal component analysis (PCA); explained variance
- [ ] Kernel PCA
- [ ] Truncated SVD
- [ ] Independent component analysis
- [ ] Non-negative matrix factorization
- [ ] t-SNE and UMAP
- [ ] Autoencoders for compression

### §20 Anomaly detection and pattern mining

- [ ] Statistical methods: z-score, IQR
- [ ] Isolation forest
- [ ] One-class SVM
- [ ] Local outlier factor
- [ ] Autoencoder-based detection
- [ ] Association rules: Apriori, FP-growth; support, confidence, lift
- [ ] Fraud detection as a case study

### §21 Model evaluation and metrics

- [ ] Regression: MAE, MSE, RMSE, R², adjusted R², MAPE
- [ ] Confusion matrix
- [ ] Accuracy, precision, recall, specificity, F1, F-beta
- [ ] ROC curve and AUC; precision–recall curve
- [ ] Log loss and Brier score
- [ ] Probability calibration
- [ ] Threshold selection and cost-sensitive decisions
- [ ] Macro, micro and weighted averaging
- [ ] Ranking metrics: precision@k, MAP, NDCG, MRR
- [ ] Cross-validation: k-fold, stratified, leave-one-out, time series, nested
- [ ] Comparing models with statistical tests
- [ ] Error analysis by subgroup

### §22 Hyperparameter tuning

- [ ] Grid search and random search
- [ ] Bayesian optimization
- [ ] Successive halving and Hyperband
- [ ] Optuna and Ray Tune
- [ ] Early stopping
- [ ] AutoML

### §23 Neural network fundamentals

- [ ] Neuron, weights, bias
- [ ] Multilayer perceptron; layers and depth
- [ ] Activations: sigmoid, tanh, ReLU, Leaky ReLU, GELU, SiLU, softmax
- [ ] Forward pass
- [ ] Loss functions: MSE, MAE, cross-entropy, hinge, focal, contrastive
- [ ] Backpropagation and the chain rule
- [ ] Universal approximation theorem
- [ ] Implementing a network from scratch

### §24 Training deep networks

- [ ] Epochs, batches, iterations
- [ ] Weight initialization: Xavier, He
- [ ] Vanishing and exploding gradients
- [ ] Optimizers and learning-rate schedules; warm-up
- [ ] Batch, layer, group and RMS normalization
- [ ] Dropout, weight decay, early stopping, label smoothing
- [ ] Residual (skip) connections
- [ ] Gradient clipping and accumulation
- [ ] Mixed-precision training
- [ ] Transfer learning and fine-tuning
- [ ] Debugging: overfit one batch, check shapes, inspect losses and gradients
- [ ] Reproducibility and seeds

### §25 PyTorch and frameworks

- [ ] Tensors and device (CPU/GPU) management
- [ ] Autograd
- [ ] `nn.Module`, layers, loss functions, optimizers
- [ ] `Dataset` and `DataLoader`
- [ ] Training and evaluation loops
- [ ] Saving and loading checkpoints
- [ ] TensorBoard and Weights & Biases
- [ ] PyTorch Lightning
- [ ] `torch.compile`
- [ ] TensorFlow, Keras and JAX (awareness)
- [ ] GPUs, CUDA and memory errors

### §26 Convolutional networks and computer vision

- [ ] Images as tensors
- [ ] Convolution, filters, stride, padding, pooling, receptive field
- [ ] Architectures: LeNet, AlexNet, VGG, Inception, ResNet, DenseNet, MobileNet, EfficientNet, ConvNeXt
- [ ] Image classification and augmentation
- [ ] Object detection: R-CNN family, YOLO, SSD, DETR; IoU, NMS, mAP
- [ ] Segmentation: U-Net, Mask R-CNN, Segment Anything
- [ ] Face, pose and keypoint tasks
- [ ] OCR
- [ ] Vision transformers
- [ ] Video and 3D vision *(advanced)*
- [ ] OpenCV and torchvision

### §27 Sequence models

- [ ] Sequential data
- [ ] Recurrent neural networks and backpropagation through time
- [ ] LSTM and GRU
- [ ] Bidirectional and deep RNNs
- [ ] Encoder–decoder (seq2seq)
- [ ] Attention in seq2seq
- [ ] Teacher forcing and beam search
- [ ] Temporal convolutions
- [ ] State space models and Mamba *(advanced)*

### §28 Natural language processing

- [ ] Text cleaning, tokenization, stemming, lemmatization, stop words
- [ ] Bag of words and TF-IDF
- [ ] N-gram language models
- [ ] Word embeddings: word2vec, GloVe, fastText
- [ ] Subword tokenization: BPE, WordPiece, SentencePiece
- [ ] Tasks: classification, named-entity recognition, tagging, parsing, translation, summarization, question answering
- [ ] Metrics: BLEU, ROUGE, perplexity
- [ ] NLTK, spaCy, Hugging Face
- [ ] Multilingual and Indic-language NLP

### §29 Transformers

- [ ] Self-attention: queries, keys, values
- [ ] Scaled dot-product and multi-head attention
- [ ] Causal masking and cross-attention
- [ ] Positional encodings, including RoPE
- [ ] Feed-forward blocks, residuals, normalization
- [ ] Encoder-only, decoder-only and encoder–decoder models
- [ ] BERT, GPT and T5
- [ ] KV cache, grouped-query and flash attention *(advanced)*
- [ ] Mixture of experts *(advanced)*

### §30 Large language models

- [ ] Tokens and context windows
- [ ] Pretraining and scaling laws
- [ ] Instruction tuning
- [ ] Preference alignment: RLHF, DPO
- [ ] Reasoning models and chain of thought
- [ ] Fine-tuning: full, LoRA, QLoRA
- [ ] Sampling: greedy, temperature, top-k, top-p
- [ ] Hallucination and grounding
- [ ] Benchmarks and evaluation
- [ ] Open-weight vs API models
- [ ] Distillation

### §31 Building applications with LLMs

- [ ] Prompt design
- [ ] Using model APIs; streaming; structured outputs
- [ ] Embeddings and semantic search
- [ ] Vector databases
- [ ] Retrieval-augmented generation: chunking, retrieval, reranking
- [ ] Tool use and function calling
- [ ] Agents, memory and planning
- [ ] Model Context Protocol (MCP)
- [ ] Evaluations and tracing
- [ ] Guardrails and prompt injection
- [ ] Cost, latency and caching

### §32 Generative models

- [ ] Autoencoders and variational autoencoders; ELBO
- [ ] GANs: generator, discriminator, mode collapse
- [ ] Autoregressive models
- [ ] Normalizing flows
- [ ] Energy-based models
- [ ] Diffusion models; latent diffusion; classifier-free guidance
- [ ] Flow matching *(advanced)*
- [ ] Text-to-image, audio and video generation
- [ ] Evaluating generated output: FID, human judgement

### §33 Reinforcement learning

- [ ] Agent, environment, state, action, reward
- [ ] Exploration vs exploitation; multi-armed bandits
- [ ] Markov decision processes
- [ ] Returns, discounting, value functions
- [ ] Bellman equations; dynamic programming
- [ ] Monte Carlo and temporal-difference learning
- [ ] Q-learning and SARSA
- [ ] Deep Q-networks
- [ ] Policy gradients and actor–critic
- [ ] PPO, SAC
- [ ] Model-based and offline RL; imitation learning
- [ ] Gymnasium environments

### §34 Time series

- [ ] Trend, seasonality, noise
- [ ] Stationarity and differencing
- [ ] Autocorrelation
- [ ] Moving averages and exponential smoothing
- [ ] ARIMA and SARIMA
- [ ] Prophet
- [ ] ML and deep-learning forecasting
- [ ] Walk-forward validation
- [ ] Forecast metrics and uncertainty

### §35 Recommender systems

- [ ] Popularity and content-based methods
- [ ] Collaborative filtering
- [ ] Matrix factorization
- [ ] Implicit vs explicit feedback
- [ ] Two-tower retrieval and ranking models
- [ ] Cold-start problem
- [ ] Online evaluation and feedback loops

### §36 Other areas

- [ ] Graph neural networks
- [ ] Speech recognition and synthesis
- [ ] Multimodal models
- [ ] Self-supervised and contrastive learning
- [ ] Few-shot, zero-shot and meta-learning
- [ ] Active, continual and federated learning
- [ ] Causal inference
- [ ] Robotics
- [ ] ML for science: proteins, weather, physics, rocketry

### §37 MLOps and deployment

- [ ] Saving models: pickle risks, joblib, safetensors, ONNX
- [ ] Serving with FastAPI
- [ ] Batch vs real-time vs edge inference
- [ ] Docker
- [ ] Experiment tracking with MLflow
- [ ] Data and model versioning; model registry; DVC
- [ ] Pipelines and orchestration: Airflow, Prefect, Kubeflow
- [ ] Feature stores
- [ ] CI/CD and testing for ML
- [ ] Monitoring and drift detection
- [ ] Retraining strategies
- [ ] Cloud platforms: AWS SageMaker, Google Vertex AI, Azure ML
- [ ] ML system design

### §38 Large-scale and efficient ML

- [ ] Data, model and pipeline parallelism
- [ ] Distributed training: DDP, FSDP
- [ ] Quantization and pruning
- [ ] Inference engines: vLLM, llama.cpp, TensorRT
- [ ] Speculative decoding and batching
- [ ] CUDA kernels and profiling *(advanced)*

### §39 Responsible AI and safety

- [ ] Bias and fairness metrics
- [ ] Privacy and differential privacy
- [ ] Explainability: SHAP, LIME, saliency maps
- [ ] Robustness and adversarial examples
- [ ] Data poisoning and model security
- [ ] Model cards and datasheets
- [ ] Copyright, consent and regulation
- [ ] Deepfakes and misuse
- [ ] AI alignment and interpretability research

### §40 Learning theory and probabilistic ML *(advanced)*

- [ ] PAC learning
- [ ] VC dimension and Rademacher complexity
- [ ] Generalization bounds; double descent
- [ ] Bayesian inference; MCMC; variational inference
- [ ] Graphical models: Bayesian networks, Markov random fields, hidden Markov models

### §41 Research skills and career

- [ ] Reading papers efficiently
- [ ] Reproducing results
- [ ] Ablation studies and fair comparisons
- [ ] Writing reports and presenting
- [ ] Portfolio on GitHub and Kaggle
- [ ] Roles: data analyst, data scientist, ML engineer, research scientist
- [ ] Interviews: coding, ML theory, system design

## A–Z quick index

Look up any term here; the § number points to its section in the Complete topic index.

| Letter | Terms (§ section) |
| --- | --- |
| A | A/B testing §9, activation functions §23, Adam §10, agents §31, anomaly detection §20, ARIMA §34, attention §29, AUC §21, autoencoders §32, autograd §25 |
| B | backpropagation §23, bagging §17, batch normalization §24, Bayes’ theorem §8, BERT §29, bias–variance §13, boosting §17 |
| C | calibration §21, clustering §18, CNN §26, confusion matrix §21, cross-entropy §8 §23, cross-validation §21, curse of dimensionality §13 |
| D | data leakage §11, DBSCAN §18, decision trees §17, diffusion §32, drift §37, dropout §24 |
| E | early stopping §22 §24, eigenvalues §6, embeddings §28 §31, ensembles §17, entropy §8, evaluation metrics §21 |
| F | F1 score §21, feature engineering §12, federated learning §36, fine-tuning §24 §30 |
| G | GAN §32, Gaussian mixtures §18, gradient boosting §17, gradient descent §10, graph neural networks §36 |
| H | hallucination §30, hyperparameter tuning §22 |
| I | imbalanced data §11, imputation §11, isolation forest §20 |
| J | Jacobian §7, JAX §25 |
| K | k-means §18, KNN §16, kernel trick §16, KL divergence §8 |
| L | lasso §14, linear regression §14, logistic regression §15, LoRA §30, loss functions §10 §23, LSTM §27 |
| M | Markov decision process §33, MLE §9, MLOps §37, momentum §10, MCP §31 |
| N | naive Bayes §16, neural networks §23, NER §28, NumPy §3 |
| O | object detection §26, one-hot encoding §11, ONNX §37, overfitting §13 |
| P | pandas §4, PCA §19, perceptron §15, precision and recall §21, PyTorch §25, prompt design §31 |
| Q | Q-learning §33, quantization §38 |
| R | RAG §31, random forest §17, recommender systems §35, regularization §13, ReLU §23, RLHF §30, ROC §21, RNN §27 |
| S | scikit-learn §11, SHAP §39, softmax §15, SQL §2, SVD §6, SVM §16 |
| T | TF-IDF §12 §28, time series §34, tokenization §28, transfer learning §24, transformers §29, t-SNE §19 |
| U | U-Net §26, UMAP §19, underfitting §13 |
| V | VAE §32, vanishing gradients §24, vector databases §31, vision transformers §26 |
| W | warm-up §24, weight initialization §24, word2vec §28 |
| X | XGBoost §17 |
| Y | YOLO §26 |
| Z | z-score §20, zero-shot learning §36 |

## Projects and resources

Build at least three projects per level.

| Level | Project ideas |
| --- | --- |
| Beginner | Teachable Machine classifier, data story with charts, house-price prediction, spam detector, flower classification, linear regression from scratch |
| Intermediate | Customer segmentation, movie recommender, credit-risk model with a full pipeline, sales forecasting, digit recogniser from scratch, plant-disease classifier |
| Advanced | Tiny GPT from scratch, question answering over your notes (RAG), fine-tune a small open model, train a game-playing agent, small diffusion model, deployed and monitored model API |
| Capstone | One deployed, documented project in your chosen track, with an honest evaluation |

Resources:

- Start here: [Teachable Machine](https://teachablemachine.withgoogle.com/), [Kaggle Learn](https://www.kaggle.com/learn), [Google Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course)
- Maths: 3Blue1Brown (linear algebra, calculus, neural networks), Khan Academy, *Mathematics for Machine Learning* (Deisenroth, Faisal, Ong; free online)
- Courses: Andrew Ng’s Machine Learning Specialization and Deep Learning Specialization, [fast.ai Practical Deep Learning](https://course.fast.ai/), Andrej Karpathy’s *Neural Networks: Zero to Hero*, Stanford CS229, CS231n and CS224n, NPTEL machine learning courses
- Books: *Hands-On Machine Learning* (Aurélien Géron), *An Introduction to Statistical Learning* (James and others, free), *Pattern Recognition and Machine Learning* (Bishop), *Deep Learning* (Goodfellow, Bengio, Courville), *Dive into Deep Learning* ([d2l.ai](https://d2l.ai/)), *Designing Machine Learning Systems* (Chip Huyen), *Reinforcement Learning* (Sutton & Barto, free)
- Documentation: [scikit-learn](https://scikit-learn.org/), [PyTorch](https://pytorch.org/tutorials/), [Hugging Face Learn](https://huggingface.co/learn)
- Free compute: Google Colab and Kaggle notebooks
- Accounts: many paid APIs and cloud services require you to be 18, so check the age rules and ask a parent before signing up; the free tools above are enough for a long way.
