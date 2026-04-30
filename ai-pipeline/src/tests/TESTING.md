# Testing Guide - Azure Migration

Quick guide for testing the migrated agents.

## Quick Start

### 1. Navigate to Test Directory
```bash
cd ai-pipeline/src/tests/test_agents
```

### 2. Run All Agent Tests
```bash
python test_all_agents.py
```

This will test all 6 agents and show a summary.

### 3. Run Individual Agent Tests
```bash
# Test Tier 1 agents (no LLM required)
python test_jd_matcher.py        # Agent 1: JD Matching
python test_risk_analyzer.py     # Agent 4: Risk Detection (Tier 1 part)

# Test LLM agents (will show placeholders until LLM configured)
python test_consistency_checker.py   # Agent 2: Consistency
python test_skills_assessor.py       # Agent 3: Final Synthesis
python test_career_progression.py    # Agent 5: Career Trajectory
python test_depth_analyzer.py        # Agent 6: Depth Analysis
```

## Expected Results

###  Should Work Now (No LLM Required)
- **JD Matcher**: Produces match scores, skill analysis
- **Risk Analyzer (Tier 1)**: Detects buzzwords, vague phrases, risk signals

###  Placeholder (Until LLM Configured)
- **Consistency Checker**: Returns placeholder
- **Skills Assessor**: Returns placeholder
- **Career Progression**: Returns placeholder
- **Depth Analyzer**: Returns placeholder

These agents have the correct structure and will work once you configure LLM API keys.

## Configure LLM (Optional)

To test LLM agents, set environment variables:

```bash
# Option 1: Anthropic Claude
export ANTHROPIC_API_KEY=your_key_here

# Option 2: Azure OpenAI
export AZURE_OPENAI_API_KEY=your_key_here
export AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
```

## Test Data

All test files are in `src/tests/test_agents/test_data/`:
- `test1.json` - Default test case
- `test2.json` through `test9.json` - Additional scenarios
- `test_template.json` - Template for new tests

## Full Pipeline Test (After Orchestrator Migration)

Once the orchestrator is migrated, you can run full pipeline tests:

```bash
cd ai-pipeline/src/tests/test_agents

# Run with default test
python run_test.py

# Run with specific test
python run_test.py test2.json

# List available tests
python run_test.py --list
```

## Troubleshooting

### Import Errors
Make sure you're in the correct directory:
```bash
cd ai-pipeline/src/tests/test_agents
```

### Missing Dependencies
Install requirements:
```bash
pip install -r ../../requirements.txt
```

### Path Issues on Windows
If you get path errors, try running from project root:
```bash
python ai-pipeline/src/tests/test_agents/test_all_agents.py
```

## Next Steps

1.  **Current**: Test individual agents
2. ⏳ **Next**: Migrate orchestrator (`graph.py` → `orchestrator.py`)
3. ⏳ **Then**: Test full pipeline with `run_test.py`
4. ⏳ **Finally**: Run batch tests and verify results

## Test Coverage

| Agent | Test File | Status |
|-------|-----------|--------|
| Agent 1: JD Matcher | `test_jd_matcher.py` |  Ready |
| Agent 2: Consistency | `test_consistency_checker.py` |  Ready |
| Agent 3: Skills Assessor | `test_skills_assessor.py` |  Ready |
| Agent 4: Risk Analyzer | `test_risk_analyzer.py` |  Ready |
| Agent 5: Career Progression | `test_career_progression.py` |  Ready |
| Agent 6: Depth Analyzer | `test_depth_analyzer.py` |  Ready |
| Full Pipeline | `run_test.py` | ⏳ Needs orchestrator |

## Documentation

See `src/tests/test_agents/README.md` for detailed documentation.
