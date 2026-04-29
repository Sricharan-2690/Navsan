# Agent Tests

Individual test scripts for all migrated agents in the Azure DevOps structure.

## Test Files

### Individual Agent Tests
- `test_jd_matcher.py` - Agent 1: JD Match Scoring (Tier 1, no LLM)
- `test_consistency_checker.py` - Agent 2: Resume vs Interview Consistency
- `test_skills_assessor.py` - Agent 3: Final Synthesis & Scoring (most critical)
- `test_risk_analyzer.py` - Agent 4: Risk Detection (Tier 1 + LLM)
- `test_career_progression.py` - Agent 5: Career Trajectory Analysis
- `test_depth_analyzer.py` - Agent 6: Expertise Depth Analysis

### Master Test Runner
- `test_all_agents.py` - Runs all agent tests and reports summary

### Full Pipeline Test
- `run_test.py` - Full pipeline test with orchestrator (requires orchestrator migration)

## Running Tests

### Run Individual Agent Test
```bash
# From project root
cd ai-pipeline/src/tests/test_agents

# Test specific agent
python test_jd_matcher.py
python test_consistency_checker.py
python test_skills_assessor.py
python test_risk_analyzer.py
python test_career_progression.py
python test_depth_analyzer.py
```

### Run All Agent Tests
```bash
# From project root
cd ai-pipeline/src/tests/test_agents

# Run all tests
python test_all_agents.py
```

### Run Full Pipeline Test (requires orchestrator)
```bash
# From project root
cd ai-pipeline/src/tests/test_agents

# Run with default test (test1.json)
python run_test.py

# Run with specific test file
python run_test.py test2.json

# List available test files
python run_test.py --list
```

## Test Data

All test JSON files are located in `test_data/`:
- `test1.json` through `test9.json` - Various candidate scenarios
- `test3.1.json` - Additional test case
- `test_template.json` - Template for creating new tests

## Expected Results

### Tier 1 Agents (No LLM Required)
- **JD Matcher**: Should produce match scores, skill analysis
- **Risk Analyzer (Tier 1)**: Should detect buzzwords, vague phrases, risk signals

### LLM Agents (Placeholder Until LLM Configured)
- **Consistency Checker**: Returns placeholder (LLM not configured)
- **Skills Assessor**: Returns placeholder (LLM not configured)
- **Career Progression**: Returns placeholder (LLM not configured)
- **Depth Analyzer**: Returns placeholder (LLM not configured)

Once LLM client is configured with API keys, these agents will produce actual analysis.

## Agent Architecture Notes

### Agent 3 (Skills Assessor) - CRITICAL
This is the **final synthesis agent** that:
- Combines outputs from all other agents
- Calculates ALL final scores internally using LLM
- Produces the complete evaluation report
- Makes the final hiring recommendation

The report files (`report_assembler.py`, `score_calculator.py`) extract and validate Agent 3's output, they do NOT recalculate scores.

### Agent Numbering (Original → Azure)
| Original | Azure | Function Name | Description |
|----------|-------|---------------|-------------|
| Agent 1 | Agent 2 | `run_consistency_checker` | Consistency analysis |
| Agent 2 | Agent 6 | `run_depth_analyzer` | Depth analysis |
| Agent 3 | Agent 4 | `run_risk_analyzer` | Risk detection |
| Agent 4 | Agent 5 | `run_career_progression` | Career trajectory |
| Agent 5 | Agent 3 | `run_skills_assessor` | Final synthesis |
| - | Agent 1 | `run_jd_matcher` | JD matching (Tier 1) |

## Critical Fixes Preserved

### Overall Depth Calculation Fix (Agent 6)
The depth analyzer excludes `insufficient_signal` topics from the overall depth calculation. This fix is preserved in the migrated code.

### Cross-Reference Logic (Agent 3)
The skills assessor only deducts points for skills that were actually discussed in the interview, not for skills that weren't mentioned.

## Troubleshooting

### Import Errors
If you get import errors, make sure you're running from the correct directory:
```bash
cd ai-pipeline/src/tests/test_agents
python test_jd_matcher.py
```

### Missing Dependencies
Install required packages:
```bash
pip install -r ai-pipeline/requirements.txt
```

### LLM API Keys
For LLM agents to work, set environment variables:
```bash
export ANTHROPIC_API_KEY=your_key_here
# or
export AZURE_OPENAI_API_KEY=your_key_here
export AZURE_OPENAI_ENDPOINT=your_endpoint_here
```

## Next Steps

1.  Test individual agents (current phase)
2. ⏳ Migrate orchestrator (`graph.py` → `orchestrator.py`)
3. ⏳ Test full pipeline with `run_test.py`
4. ⏳ Run batch tests
5. ⏳ Verify results match baseline
