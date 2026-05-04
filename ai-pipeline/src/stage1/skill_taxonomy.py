"""Skill taxonomy with alias mapping — the foundation of accurate skill matching.

Every skill has a canonical name and a list of aliases. When we extract "K8s" from a resume
and "Kubernetes" from a JD, both resolve to the same canonical skill. Without this,
the product shows false negatives and looks broken.

The taxonomy is organized by category for readability and potential future filtering.
"""

# Each entry: canonical_name -> set of aliases (all lowercased for matching)
# The canonical name is also included as an alias for self-matching.

_RAW_TAXONOMY: dict[str, dict[str, list[str]]] = {
    "languages": {
        "Python": ["python", "python3", "py"],
        "JavaScript": ["javascript", "js", "es6", "es2015", "ecmascript"],
        "TypeScript": ["typescript", "ts"],
        "Java": ["java", "j2ee", "jdk"],
        "C++": ["c++", "cpp", "c plus plus"],
        "C#": ["c#", "csharp", "c sharp", ".net c#"],
        "C": ["c language", "ansi c"],
        "Go": ["golang"],  # "go" alone is too ambiguous — only match "golang" or "Go " near tech context
        "Rust": ["rust", "rust-lang"],
        "Ruby": ["ruby", "rb"],
        "PHP": ["php", "php7", "php8"],
        "Swift": ["swift"],
        "Kotlin": ["kotlin", "kt"],
        "Scala": ["scala"],
        "R": ["r language", "r programming", "rlang"],
        "Dart": ["dart"],
        "Lua": ["lua"],
        "Perl": ["perl"],
        "Haskell": ["haskell"],
        "Elixir": ["elixir"],
        "Clojure": ["clojure"],
        "SQL": ["sql", "structured query language"],
        "Bash": ["bash", "shell", "shell scripting", "sh", "zsh"],
        "PowerShell": ["powershell", "ps1"],
        "MATLAB": ["matlab"],
        "Objective-C": ["objective-c", "objc", "obj-c"],
        "Assembly": ["assembly", "asm", "x86"],
    },
    "frontend": {
        "React": ["react", "reactjs", "react.js", "react js"],
        "Next.js": ["next.js", "nextjs", "next js", "next"],
        "Vue.js": ["vue", "vuejs", "vue.js", "vue js", "vue 3"],
        "Angular": ["angular", "angularjs", "angular.js", "angular 2+"],
        "Svelte": ["svelte", "sveltekit"],
        "HTML": ["html", "html5"],
        "CSS": ["css", "css3"],
        "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"],
        "Bootstrap": ["bootstrap"],
        "Material UI": ["material ui", "mui", "material-ui"],
        "Sass": ["sass", "scss"],
        "Less": ["less"],
        "jQuery": ["jquery"],
        "Redux": ["redux", "redux toolkit", "rtk"],
        "Zustand": ["zustand"],
        "Webpack": ["webpack"],
        "Vite": ["vite", "vitejs"],
        "Storybook": ["storybook"],
        "Framer Motion": ["framer motion", "framer"],
        "Three.js": ["three.js", "threejs"],
        "D3.js": ["d3", "d3.js", "d3js"],
        "WebGL": ["webgl"],
        "Web Components": ["web components", "custom elements"],
    },
    "backend": {
        "Node.js": ["node", "nodejs", "node.js", "node js"],
        "Express.js": ["express", "expressjs", "express.js"],
        "FastAPI": ["fastapi", "fast api"],
        "Django": ["django"],
        "Flask": ["flask"],
        "Spring Boot": ["spring boot", "spring", "springboot"],
        "ASP.NET": ["asp.net", "aspnet", ".net core", "dotnet", ".net"],
        "Ruby on Rails": ["rails", "ruby on rails", "ror"],
        "Laravel": ["laravel"],
        "NestJS": ["nestjs", "nest.js", "nest"],
        "Gin": ["gin", "gin-gonic"],
        "Fiber": ["fiber"],
        "Phoenix": ["phoenix"],
        "GraphQL": ["graphql", "gql"],
        "REST": ["rest", "restful", "rest api", "restful api"],
        "gRPC": ["grpc", "g-rpc"],
        "WebSocket": ["websocket", "websockets", "ws"],
        "Nginx": ["nginx"],
        "Apache": ["apache", "httpd"],
        "Caddy": ["caddy"],
    },
    "databases": {
        "PostgreSQL": ["postgresql", "postgres", "pg", "psql"],
        "MySQL": ["mysql"],
        "MongoDB": ["mongodb", "mongo"],
        "Redis": ["redis"],
        "Elasticsearch": ["elasticsearch", "elastic", "es"],
        "DynamoDB": ["dynamodb", "dynamo"],
        "Cassandra": ["cassandra"],
        "SQLite": ["sqlite", "sqlite3"],
        "SQL Server": ["sql server", "mssql", "microsoft sql server", "ms sql"],
        "Oracle DB": ["oracle", "oracle db", "oracle database", "plsql", "pl/sql"],
        "Neo4j": ["neo4j"],
        "CockroachDB": ["cockroachdb", "cockroach"],
        "Supabase": ["supabase"],
        "Firebase": ["firebase", "firestore"],
        "Pinecone": ["pinecone"],
        "Weaviate": ["weaviate"],
        "Qdrant": ["qdrant"],
        "Milvus": ["milvus"],
        "ChromaDB": ["chromadb", "chroma"],
        "InfluxDB": ["influxdb", "influx"],
        "TimescaleDB": ["timescaledb", "timescale"],
        "ClickHouse": ["clickhouse"],
    },
    "cloud_and_infra": {
        "AWS": ["aws", "amazon web services", "amazon aws"],
        "Google Cloud": ["gcp", "google cloud", "google cloud platform"],
        "Azure": ["azure", "microsoft azure"],
        # Compound Azure services — recognized as single tokens to prevent mid-name insertion
        "Azure Purview": ["azure purview"],
        "Azure Data Factory": ["azure data factory", "adf"],
        "Azure Data Lake": ["azure data lake", "adls"],
        "Azure DevOps": ["azure devops"],
        # Compound GCP services
        "GCP Dataflow": ["gcp dataflow", "google dataflow", "cloud dataflow"],
        "GCP Pub/Sub": ["pub/sub", "google pub/sub"],
        "GCP Composer": ["cloud composer", "gcp composer"],
        "Docker": ["docker", "dockerfile", "docker-compose", "docker compose"],
        "Kubernetes": ["kubernetes", "k8s", "kube"],
        "Terraform": ["terraform", "tf"],
        "Ansible": ["ansible"],
        "Pulumi": ["pulumi"],
        "CloudFormation": ["cloudformation", "cfn"],
        "Helm": ["helm", "helm charts"],
        "Istio": ["istio"],
        "Linux": ["linux", "ubuntu", "centos", "debian", "rhel", "red hat"],
        "AWS Lambda": ["lambda", "aws lambda", "serverless lambda"],
        "S3": ["s3", "aws s3", "amazon s3"],
        "EC2": ["ec2", "aws ec2"],
        "ECS": ["ecs", "aws ecs"],
        "EKS": ["eks", "aws eks"],
        "RDS": ["rds", "aws rds"],
        "CloudFront": ["cloudfront", "aws cloudfront"],
        "Route 53": ["route 53", "route53"],
        "VPC": ["vpc", "aws vpc"],
        "IAM": ["iam", "aws iam"],
        "GKE": ["gke", "google kubernetes engine"],
        "Cloud Run": ["cloud run", "google cloud run"],
        "BigQuery": ["bigquery", "bq"],
        "Vercel": ["vercel"],
        "Netlify": ["netlify"],
        "Railway": ["railway"],
        "Render": ["render"],
        "Heroku": ["heroku"],
        "DigitalOcean": ["digitalocean", "digital ocean"],
        # --- Added via JD mining (2026-04-09) ---
        "Cloudflare": ["cloudflare", "cloudflare workers"],
        "Serverless": ["serverless", "serverless architecture"],
    },
    "devops_and_cicd": {
        "CI/CD": ["ci/cd", "cicd", "ci cd", "continuous integration", "continuous deployment", "continuous delivery"],
        "GitHub Actions": ["github actions", "gh actions"],
        "GitLab CI": ["gitlab ci", "gitlab ci/cd", "gitlab-ci"],
        "Jenkins": ["jenkins"],
        "CircleCI": ["circleci", "circle ci"],
        "Travis CI": ["travis", "travis ci", "travisci"],
        "ArgoCD": ["argocd", "argo cd", "argo"],
        "Git": ["git"],
        "GitHub": ["github"],
        "GitLab": ["gitlab"],
        "Bitbucket": ["bitbucket"],
        "Prometheus": ["prometheus"],
        "Grafana": ["grafana"],
        "Datadog": ["datadog"],
        "New Relic": ["new relic", "newrelic"],
        "PagerDuty": ["pagerduty"],
        "Sentry": ["sentry"],
        "ELK Stack": ["elk", "elk stack", "elastic stack"],
        "Splunk": ["splunk"],
        "Vagrant": ["vagrant"],
    },
    "data_and_ml": {
        "Machine Learning": ["machine learning", "ml"],
        "Deep Learning": ["deep learning", "dl"],
        "NLP": ["nlp", "natural language processing"],
        "Computer Vision": ["computer vision", "cv", "image recognition"],
        "TensorFlow": ["tensorflow"],
        "PyTorch": ["pytorch"],
        "Keras": ["keras"],
        "scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
        "Pandas": ["pandas"],
        "NumPy": ["numpy"],
        "SciPy": ["scipy"],
        "Hugging Face": ["hugging face", "huggingface", "hf", "transformers"],
        "LangChain": ["langchain"],
        "LlamaIndex": ["llamaindex", "llama index"],
        "OpenAI API": ["openai", "openai api", "gpt api", "chatgpt api"],
        "Claude API": ["claude", "claude api", "anthropic", "anthropic api"],
        "Apache Spark": ["spark", "apache spark", "pyspark"],
        "Apache Kafka": ["kafka", "apache kafka"],
        "Apache Airflow": ["airflow", "apache airflow"],
        "dbt": ["dbt", "data build tool"],
        "Snowflake": ["snowflake"],
        "Databricks": ["databricks"],
        "Apache Flink": ["flink", "apache flink"],
        "Apache Beam": ["beam", "apache beam"],
        "Hadoop": ["hadoop", "hdfs", "mapreduce"],
        "ETL": ["etl", "extract transform load"],
        "Data Pipeline": ["data pipeline", "data pipelines"],
        "Feature Engineering": ["feature engineering"],
        "MLOps": ["mlops", "ml ops"],
        "LLM": ["llm", "large language model", "large language models"],
        "RAG": ["rag", "retrieval augmented generation"],
        "Vector Database": ["vector database", "vector db", "vector store"],
        "Embeddings": ["embeddings", "word embeddings", "sentence embeddings"],
        "Fine-tuning": ["fine-tuning", "fine tuning", "finetuning"],
        "Prompt Engineering": ["prompt engineering"],
        "Jupyter": ["jupyter", "jupyter notebook", "jupyterlab"],
        "Matplotlib": ["matplotlib"],
        "Seaborn": ["seaborn"],
        "Tableau": ["tableau"],
        "Power BI": ["power bi", "powerbi"],
        "Looker": ["looker"],
        # --- Added via JD mining (2026-04-09, 5K JDs analyzed) ---
        "Generative AI": ["generative ai", "gen ai", "genai"],
        "AI Agents": ["ai agent", "ai agents", "agentic"],  # "agent" alone too ambiguous — context guard below
        "Multimodal": ["multimodal", "multi-modal", "multimodal ai"],
        "Forecasting": ["forecasting", "time series forecasting"],
        "A/B Testing": ["a/b testing", "ab testing", "experimentation", "experiment design"],
        "MLflow": ["mlflow", "ml flow"],
        "Delta Lake": ["delta lake", "lakehouse", "data lakehouse"],
        "Data Governance": ["data governance", "data catalog", "data lineage"],
    },
    "mobile": {
        "React Native": ["react native", "rn"],
        "Flutter": ["flutter"],
        "iOS": ["ios", "ios development"],
        "Android": ["android", "android development"],
        "SwiftUI": ["swiftui"],
        "Jetpack Compose": ["jetpack compose", "compose"],
        "Expo": ["expo"],
        "Xamarin": ["xamarin"],
        "Ionic": ["ionic"],
    },
    "testing": {
        "Unit Testing": ["unit testing", "unit tests"],
        "Integration Testing": ["integration testing", "integration tests"],
        "E2E Testing": ["e2e testing", "end to end testing", "end-to-end testing"],
        "Jest": ["jest"],
        "Pytest": ["pytest"],
        "Cypress": ["cypress"],
        "Playwright": ["playwright"],
        "Selenium": ["selenium", "selenium webdriver"],
        "Mocha": ["mocha"],
        "JUnit": ["junit"],
        "TestNG": ["testng"],
        "Vitest": ["vitest"],
        "Testing Library": ["testing library", "react testing library", "rtl"],
        "TDD": ["tdd", "test driven development", "test-driven development"],
        "BDD": ["bdd", "behavior driven development"],
        "Load Testing": ["load testing", "performance testing"],
        "k6": ["k6"],
        "Locust": ["locust"],
        "JMeter": ["jmeter"],
    },
    "security": {
        "OAuth": ["oauth", "oauth2", "oauth 2.0", "oidc", "openid connect"],
        "JWT": ["jwt", "json web token", "json web tokens"],
        "SAML": ["saml"],
        "SSO": ["sso", "single sign-on", "single sign on"],
        "OWASP": ["owasp"],
        "Penetration Testing": ["penetration testing", "pen testing", "pentest"],
        "SOC 2": ["soc 2", "soc2"],
        "HIPAA": ["hipaa"],
        "GDPR": ["gdpr"],
        "Encryption": ["encryption", "aes", "rsa"],
        "TLS/SSL": ["tls", "ssl", "tls/ssl"],
    },
    "tools_and_practices": {
        "Agile": ["agile", "agile methodology"],
        "Scrum": ["scrum"],
        "Kanban": ["kanban"],
        "Jira": ["jira"],
        "Confluence": ["confluence"],
        "Slack": ["slack"],
        "Figma": ["figma"],
        "Notion": ["notion"],
        "REST API Design": ["rest api design", "api design"],
        "Microservices": ["microservices", "micro-services"],
        "Monorepo": ["monorepo", "mono-repo"],
        "Event-Driven Architecture": ["event-driven", "event driven architecture", "eda"],
        "CQRS": ["cqrs", "command query responsibility segregation"],
        "Domain-Driven Design": ["ddd", "domain-driven design", "domain driven design"],
        "System Design": ["system design", "systems design"],
        "Design Patterns": ["design patterns"],
        "Clean Architecture": ["clean architecture"],
        "Distributed Systems": ["distributed systems"],
        "Message Queue": ["message queue", "message queues", "mq"],
        "RabbitMQ": ["rabbitmq", "rabbit mq"],
        "Apache Kafka": ["kafka"],
        "Celery": ["celery"],
        "WebRTC": ["webrtc"],
        "OAuth 2.0": ["oauth 2.0"],
    },
}

# ---------------------------------------------------------------------------
# Build lookup structures
# ---------------------------------------------------------------------------

# alias (lowercase) -> canonical skill name
ALIAS_TO_CANONICAL: dict[str, str] = {}

# canonical name -> category
SKILL_TO_CATEGORY: dict[str, str] = {}

# All canonical skill names (for quick membership check)
ALL_SKILLS: set[str] = set()

for category, skills in _RAW_TAXONOMY.items():
    for canonical, aliases in skills.items():
        ALL_SKILLS.add(canonical)
        SKILL_TO_CATEGORY[canonical] = category

        # Add the canonical name itself as an alias (lowercased)
        ALIAS_TO_CANONICAL[canonical.lower()] = canonical

        # Add all explicit aliases
        for alias in aliases:
            ALIAS_TO_CANONICAL[alias.lower()] = canonical


def resolve_skill(text: str) -> str | None:
    """Resolve a text string to its canonical skill name, or None if not a known skill."""
    return ALIAS_TO_CANONICAL.get(text.lower().strip())


def resolve_skills(skills: list[str]) -> set[str]:
    """Resolve a list of extracted skill strings to canonical names. Deduplicates."""
    resolved = set()
    for s in skills:
        canonical = resolve_skill(s)
        if canonical:
            resolved.add(canonical)
    return resolved


def get_skill_category(canonical_name: str) -> str | None:
    """Get the category of a canonical skill."""
    return SKILL_TO_CATEGORY.get(canonical_name)


# ---------------------------------------------------------------------------
# Cloud ecosystem mapping — prevents cross-cloud keyword insertion
# ---------------------------------------------------------------------------

# Maps canonical skill name -> cloud provider. Skills not in this map are
# cloud-neutral (e.g. Docker, Kubernetes, Terraform work with any cloud).
SKILL_TO_CLOUD: dict[str, str] = {
    # AWS
    "AWS": "aws", "AWS Lambda": "aws", "S3": "aws", "EC2": "aws",
    "ECS": "aws", "EKS": "aws", "RDS": "aws", "CloudFront": "aws",
    "Route 53": "aws", "VPC": "aws", "IAM": "aws", "CloudFormation": "aws",
    "DynamoDB": "aws",
    # GCP
    "Google Cloud": "gcp", "GKE": "gcp", "Cloud Run": "gcp",
    "BigQuery": "gcp", "GCP Dataflow": "gcp", "GCP Pub/Sub": "gcp",
    "GCP Composer": "gcp",
    # Azure
    "Azure": "azure", "Azure Purview": "azure", "Azure Data Factory": "azure",
    "Azure Data Lake": "azure", "Azure DevOps": "azure", "SQL Server": "azure",
    # DigitalOcean
    "DigitalOcean": "digitalocean",
}

# Skills that should only be inserted into certain technical contexts.
# Key = canonical skill name, value = set of compatible domain keywords
# that must appear in the bullet for insertion to make sense.
SKILL_CONTEXTS: dict[str, set[str]] = {
    "TypeScript": {"frontend", "full-stack", "fullstack", "api", "node", "react",
                   "angular", "vue", "next", "web", "ui", "interface", "component"},
    "Docker": {"container", "deploy", "microservice", "ci/cd", "pipeline",
               "build", "image", "kubernetes", "orchestrat"},
    "React": {"frontend", "ui", "web", "component", "interface", "dashboard",
              "page", "render", "jsx", "dom"},
    "DigitalOcean": {"hosting", "droplet", "managed database", "cloud hosting"},
    "AI Agents": {"ai", "llm", "ml", "machine learning", "autonom", "orchestrat",
                  "langchain", "autogen", "crewai", "workflow", "generative",
                  "model", "prompt", "reasoning", "tool use"},
}

# Explicit incompatibility rules: never insert skill X into a bullet containing Y.
# Format: {skill_to_insert: {words_that_block_insertion}}
SKILL_INCOMPATIBLE: dict[str, set[str]] = {
    "TypeScript": {"pyspark", "databricks", "etl", "elt", "data warehouse",
                   "edw", "airflow", "dataflow", "bigquery", "batch",
                   "spark", "hadoop", "delta lake"},
    "DigitalOcean": {"aws", "gcp", "azure", "lambda", "s3", "ec2",
                     "bigquery", "dataflow", "purview", "data factory",
                     "cloud run", "ecs", "eks"},
    "React": {"etl", "elt", "data warehouse", "edw", "pipeline",
              "pyspark", "spark", "databricks", "airflow"},
    "AI Agents": {"insurance", "real estate", "customer service agent",
                  "travel agent", "sales agent", "support agent",
                  "call center", "staffing"},
}


def get_skill_cloud(canonical_name: str) -> str | None:
    """Get the cloud provider for a skill, or None if cloud-neutral."""
    return SKILL_TO_CLOUD.get(canonical_name)


def _skill_in_text(skill: str, text: str) -> bool:
    """Check if skill appears as a whole word in text (avoids 's3' matching 'class3')."""
    import re
    return bool(re.search(r'\b' + re.escape(skill.lower()) + r'\b', text.lower()))


def is_insertion_compatible(keyword: str, bullet_text: str) -> bool:
    """Check if inserting keyword into bullet_text makes technical sense.

    Returns False if:
      - keyword belongs to a different cloud than services mentioned in bullet
      - bullet contains terms from the keyword's incompatibility list
      - keyword has defined contexts and bullet doesn't match any of them
    """
    bullet_lower = bullet_text.lower()

    # Check incompatibility rules first (fastest)
    blocked_terms = SKILL_INCOMPATIBLE.get(keyword, set())
    if any(term in bullet_lower for term in blocked_terms):
        return False

    # Check cloud ecosystem conflict (word-boundary matching)
    keyword_cloud = get_skill_cloud(keyword)
    if keyword_cloud:
        for skill, cloud in SKILL_TO_CLOUD.items():
            if cloud != keyword_cloud and _skill_in_text(skill, bullet_text):
                return False

    # Check if any cloud service in the bullet conflicts with the keyword
    bullet_clouds = set()
    for skill, cloud in SKILL_TO_CLOUD.items():
        if _skill_in_text(skill, bullet_text):
            bullet_clouds.add(cloud)
    if bullet_clouds and keyword_cloud and keyword_cloud not in bullet_clouds:
        return False

    # Check context compatibility — if keyword has defined contexts,
    # the bullet must contain at least one matching domain keyword
    contexts = SKILL_CONTEXTS.get(keyword)
    if contexts:
        if not any(ctx in bullet_lower for ctx in contexts):
            return False

    return True


# Stats for verification
TOTAL_SKILLS = len(ALL_SKILLS)
TOTAL_ALIASES = len(ALIAS_TO_CANONICAL)
