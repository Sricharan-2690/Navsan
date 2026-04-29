# AI Pipeline Scoring Metrics Reference

## Overview

This document provides a comprehensive reference for the scoring methodology used in the AI-powered candidate evaluation pipeline. The system uses a multi-agent approach with dynamic scoring that reflects genuine candidate assessment rather than fixed thresholds.

## Table of Contents

1. [Scoring Architecture](#scoring-architecture)
2. [Component Scores](#component-scores)
3. [Final Score Calculation](#final-score-calculation)
4. [Recommendation Thresholds](#recommendation-thresholds)
5. [Agent-Specific Metrics](#agent-specific-metrics)
6. [Calibration & Adjustments](#calibration--adjustments)
7. [Score Interpretation](#score-interpretation)
8. [Examples](#examples)

---

## Scoring Architecture

### Multi-Agent Evaluation System

The pipeline uses 6 specialized agents that contribute to the final evaluation:

| Agent | Primary Function | Score Contribution |
|-------|------------------|-------------------|
| **JD Matcher** (Tier 1) | Skill matching & gate decision | Feeds into core_skills |
| **Risk Analyzer** (Tier 1) | Credibility & red flags | Risk penalty |
| **Consistency Checker** | Resume-transcript alignment | Cross-reference validation |
| **Career Progression** | Experience trajectory analysis | Experience relevance |
| **Depth Analyzer** | Technical knowledge depth | Domain knowledge |
| **Skills Assessor** | Final synthesis & scoring | All components |

### Dynamic Scoring Principles

- **Evidence-Based**: Scores reflect actual demonstrated capabilities
- **Conservative Bias**: Prefer under-scoring to over-scoring (false negatives > false positives)
- **Interview Coverage Aware**: Don't penalize for topics not discussed
- **Calibration Sensitive**: Adjust for candidate over/under-confidence

---

## Component Scores

### 1. Core Skills (Weight: 30%)

**Definition**: Alignment between candidate skills and job requirements.

**Calculation Method**:
- Based on Tier 1 JD Matcher results
- Considers required vs optional skills
- Factors in skill coverage percentage
- Accounts for missing critical skills

**Score Ranges**:
- **0.9-1.0**: Perfect alignment, all required skills + bonuses
- **0.7-0.9**: Strong alignment, most required skills present
- **0.5-0.7**: Adequate alignment, core skills covered
- **0.3-0.5**: Partial alignment, significant gaps
- **0.0-0.3**: Poor alignment, major skill mismatches

**Example Factors**:
```
Required Skills: React.js, TypeScript, .NET Core (3 total)
Matched: React.js, TypeScript (2/3 = 67% coverage)
Missing: .NET Core (critical backend skill)
Bonus Skills: None matched

Calculation: Base 0.67 × skill_importance_weight × gap_penalty
Result: ~0.55 (adequate but missing critical skill)
```

### 2. Experience Relevance (Weight: 25%)

**Definition**: Quality and relevance of work experience to the target role.

**Calculation Method**:
- Years of relevant experience vs requirements
- Role progression and seniority match
- Domain consistency and transferability
- Leadership/mentoring experience (for senior roles)

**Score Ranges**:
- **0.9-1.0**: Exceeds experience requirements, strong progression
- **0.7-0.9**: Meets requirements, good trajectory
- **0.5-0.7**: Adequate experience, some gaps
- **0.3-0.5**: Below requirements but transferable
- **0.0-0.3**: Insufficient or irrelevant experience

**Experience Gap Penalties**:
- **1-2 years below**: No automatic penalty
- **3+ years below**: Cap at 0.60 maximum score

### 3. Domain Knowledge (Weight: 20%)

**Definition**: Depth of technical understanding demonstrated in interview.

**Calculation Method**:
- Based on Depth Analyzer overall_depth score
- Excludes insufficient_signal topics (not discussed)
- Weighted by confidence scores
- Considers calibration assessment

**Score Ranges**:
- **0.8-1.0**: Deep understanding with specific details
- **0.6-0.8**: Solid working knowledge
- **0.4-0.6**: Basic understanding, some gaps
- **0.2-0.4**: Shallow knowledge, limited depth
- **0.0-0.2**: Insufficient demonstration

**Depth Level Mapping**:
```
Agent Output → Score Contribution
"deep" → 0.8-1.0
"adequate" → 0.5-0.7
"shallow" → 0.2-0.4
"insufficient_signal" → Excluded from calculation
```

### 4. Communication (Weight: 15%)

**Definition**: Clarity and effectiveness of technical communication.

**Calculation Method**:
- Based on Consistency Checker behavioral assessment
- Transcript quality analysis
- Technical explanation clarity
- No artificial floors applied

**Score Ranges**:
- **0.9-1.0**: Exceptional clarity and structure
- **0.7-0.9**: Strong communication, minor issues
- **0.5-0.7**: Adequate, understandable
- **0.3-0.5**: Weak but comprehensible
- **0.1-0.3**: Poor communication barriers
- **0.0-0.1**: Incomprehensible

### 5. Behavioral Fit (Weight: 10%)

**Definition**: Problem-solving approach, independence, and cultural alignment.

**Calculation Method**:
- Problem-solving methodology
- Independence and initiative signals
- Learning agility indicators
- Team collaboration evidence

**Score Ranges**:
- **0.8-1.0**: Strong leadership and initiative
- **0.6-0.8**: Good problem-solving skills
- **0.4-0.6**: Adequate behavioral signals
- **0.2-0.4**: Limited behavioral evidence
- **0.0-0.2**: Concerning behavioral patterns

---

## Final Score Calculation

### Weighted Average Formula

```
base_score = (core_skills × 0.30) + 
             (experience × 0.25) + 
             (domain × 0.20) + 
             (communication × 0.15) + 
             (behavioral × 0.10)

final_score = base_score + calibration_adjustment - risk_penalty - signal_penalty
final_score = clamp(final_score, 0.0, 1.0)
```

### Adjustment Factors

#### Calibration Adjustment (-0.10 to +0.10)
- **Sandbagging** (+0.05 to +0.10): Candidate understated abilities
- **Overreach** (-0.05 to -0.10): Candidate overstated abilities
- **Accurate** (0.00): Claims align with demonstration

#### Risk Penalty (0.0 to 0.30)
- **High credibility issues**: -0.20 to -0.30
- **Medium concerns**: -0.10 to -0.20
- **Low risk signals**: -0.05 to -0.10
- **No concerns**: 0.00

#### Low Signal Penalty (0.0 to 0.20)
- **Very brief interview**: -0.15 to -0.20
- **Limited coverage**: -0.05 to -0.15
- **Adequate signal**: 0.00

---

## Recommendation Thresholds

### Post-Processing Threshold Application

Thresholds are applied **after** score calculation to avoid reverse-engineering:

```python
if final_score >= 0.80 and risk_penalty < 0.10:
    recommendation = "strong_proceed"
elif final_score >= 0.55 and risk_penalty < 0.20:
    recommendation = "proceed"  
elif final_score >= 0.40 or risk_penalty >= 0.20:
    recommendation = "hold"
else:
    recommendation = "decline"
```

### Recommendation Meanings

| Recommendation | Score Range | Interpretation |
|---------------|-------------|----------------|
| **STRONG_PROCEED** | 0.80+ | Excellent candidate, strong hire recommendation |
| **PROCEED** | 0.55-0.79 | Good candidate, proceed to next round |
| **HOLD** | 0.40-0.54 | Borderline candidate, needs additional evaluation |
| **DECLINE** | <0.40 | Not suitable for role, decline |

---

## Agent-Specific Metrics

### JD Matcher (Tier 1)

**Key Metrics**:
- `match_score`: Overall similarity (0.0-1.0)
- `skill_coverage`: Percentage of required skills matched
- `resume_sim`: Resume-JD semantic similarity
- `transcript_sim`: Interview-JD semantic similarity

**Gate Decision Logic**:
```
if match_score >= 0.65 or (match_score >= 0.55 and risk_score < 0.15):
    decision = "RUN_LLM"  # Proceed to full evaluation
else:
    decision = "SKIP_LLM"  # Early rejection
```

### Risk Analyzer (Tier 1)

**Key Metrics**:
- `risk_score`: Overall credibility risk (0.0-1.0)
- `buzzword_density`: Ratio of buzzwords to total words
- `vague_phrase_count`: Number of unspecific claims
- `unquantified_count`: Claims lacking metrics

**Risk Categories**:
- **Overstatement**: Absolute language, superlatives
- **Unverifiable Claims**: Lack of specific evidence
- **Timeline Issues**: Inconsistent dates or gaps
- **Buzzword Overuse**: High density of technical jargon

### Consistency Checker

**Key Metrics**:
- `inconsistencies`: List of resume-transcript misalignments
- `evidence_map`: Verified vs missing claims
- `areas_to_probe`: Topics needing follow-up
- `confidence_score`: Overall consistency assessment

**Inconsistency Types**:
- **Contradiction**: Direct conflicts between sources
- **Exaggeration**: Inflated claims in one source
- **Omission**: Missing discussion of resume items
- **Timeline Mismatch**: Date inconsistencies

### Career Progression

**Key Metrics**:
- `trajectory`: Career path pattern (linear/growth/stagnant/decline)
- `trajectory_risk`: Risk level based on progression
- `domain_consistency`: Coherence of career focus
- `experience_summary`: Years and relevance analysis

**Trajectory Classifications**:
- **Linear**: Steady progression in same domain
- **Growth**: Accelerating responsibility/scope
- **Stagnant**: Limited advancement over time
- **Decline**: Reduced responsibility or frequent changes

### Depth Analyzer

**Key Metrics**:
- `overall_depth`: Weighted average depth across topics
- `topics`: Per-topic analysis with depth levels
- `calibration_signals`: Over/under-confidence indicators
- `behavioral_assessment`: Problem-solving and communication

**Depth Levels**:
- **Deep**: Specific implementation details, trade-offs
- **Adequate**: Working knowledge with some specifics
- **Shallow**: Basic understanding, limited detail
- **Insufficient Signal**: Topic not discussed

### Skills Assessor (Final Synthesis)

**Key Metrics**:
- `final_score`: Calculated overall score
- `recommendation`: Final hiring decision
- `core_skill_analysis`: Detailed skill breakdown
- `interview_guidance`: Next steps and focus areas

---

## Calibration & Adjustments

### Sandbagging Detection

**Indicators**:
- Resume understates capabilities vs interview performance
- Modest self-assessment but strong technical demonstration
- Conservative language but deep knowledge shown

**Adjustment**: +0.05 to +0.10 to final score

### Overreach Detection

**Indicators**:
- Claims exceed demonstrated knowledge
- High self-assessment but shallow explanations
- Buzzword usage without substance

**Adjustment**: -0.05 to -0.10 to final score

### Cross-Reference Validation

**Process**:
1. Tier 1 identifies skills from resume
2. Consistency Checker flags missing interview coverage
3. Skills Assessor applies -0.10 deduction if skill was actually discussed but missing

**Example**:
```
Resume: "Expert in Redis caching"
Interview: Redis never mentioned despite caching questions
Deduction: -0.10 for unverified critical skill claim
```

---

## Score Interpretation

### Score Distribution Expectations

Based on production data analysis:

| Score Range | Expected % | Candidate Quality |
|-------------|------------|-------------------|
| 0.80-1.00 | 15-20% | Top-tier candidates |
| 0.60-0.79 | 25-30% | Strong candidates |
| 0.40-0.59 | 30-35% | Average candidates |
| 0.20-0.39 | 15-20% | Below-average candidates |
| 0.00-0.19 | 5-10% | Poor candidates |

### Quality Indicators

**High-Quality Scores (0.75+)**:
- Specific technical details in responses
- Consistent resume-interview alignment
- Appropriate confidence calibration
- Clear communication patterns

**Low-Quality Scores (<0.40)**:
- Vague or buzzword-heavy responses
- Significant skill gaps or misalignments
- Poor communication clarity
- Credibility concerns

---

## Examples

### Example 1: Strong Senior Developer (Score: 0.83)

**Profile**: 8 years experience, perfect skill match, excellent communication

```
Component Scores:
- Core Skills: 0.95 (perfect match + bonus skills)
- Experience: 0.85 (exceeds requirements)
- Domain Knowledge: 0.80 (deep technical understanding)
- Communication: 0.85 (clear, structured responses)
- Behavioral Fit: 0.75 (good problem-solving evidence)

Adjustments:
- Calibration: 0.00 (accurate self-assessment)
- Risk Penalty: 0.00 (no credibility issues)
- Signal Penalty: 0.00 (comprehensive interview)

Calculation:
base_score = (0.95×0.30 + 0.85×0.25 + 0.80×0.20 + 0.85×0.15 + 0.75×0.10)
base_score = 0.285 + 0.213 + 0.160 + 0.128 + 0.075 = 0.861

final_score = 0.861 + 0.00 - 0.00 - 0.00 = 0.861
recommendation = "strong_proceed"
```

### Example 2: Entry-Level with Potential (Score: 0.72)

**Profile**: 0 years professional experience, strong fundamentals, good projects

```
Component Scores:
- Core Skills: 0.85 (all required skills via projects)
- Experience: 0.45 (no professional experience)
- Domain Knowledge: 0.75 (solid understanding)
- Communication: 0.80 (clear explanations)
- Behavioral Fit: 0.75 (good problem-solving)

Adjustments:
- Calibration: 0.00 (accurate representation)
- Risk Penalty: 0.00 (no concerns)
- Signal Penalty: 0.00 (adequate coverage)

Calculation:
base_score = (0.85×0.30 + 0.45×0.25 + 0.75×0.20 + 0.80×0.15 + 0.75×0.10)
base_score = 0.255 + 0.113 + 0.150 + 0.120 + 0.075 = 0.713

final_score = 0.713 + 0.00 - 0.00 - 0.00 = 0.713
recommendation = "proceed"
```

### Example 3: Experienced but Poor Fit (Score: 0.25)

**Profile**: 4 years experience, major skill gaps, communication issues

```
Component Scores:
- Core Skills: 0.40 (missing critical skills)
- Experience: 0.20 (below requirements)
- Domain Knowledge: 0.30 (shallow understanding)
- Communication: 0.60 (understandable but brief)
- Behavioral Fit: 0.50 (limited evidence)

Adjustments:
- Calibration: 0.00 (aligned)
- Risk Penalty: 0.10 (experience gap concerns)
- Signal Penalty: 0.05 (brief responses)

Calculation:
base_score = (0.40×0.30 + 0.20×0.25 + 0.30×0.20 + 0.60×0.15 + 0.50×0.10)
base_score = 0.120 + 0.050 + 0.060 + 0.090 + 0.050 = 0.370

final_score = 0.370 + 0.00 - 0.10 - 0.05 = 0.220
recommendation = "decline"
```

---

## Implementation Notes

### Dynamic Scoring Benefits

1. **Genuine Assessment**: Scores reflect actual candidate quality
2. **Reduced Gaming**: Cannot reverse-engineer desired scores
3. **Fair Evaluation**: Accounts for interview coverage limitations
4. **Calibrated Results**: Adjusts for candidate confidence patterns

### Monitoring & Validation

**Key Metrics to Track**:
- Score distribution across candidate pool
- Correlation between scores and hiring outcomes
- Inter-rater reliability with human evaluators
- Bias detection across demographic groups

**Quality Assurance**:
- Regular calibration against human assessments
- A/B testing of scoring methodology changes
- Feedback loop from hiring manager decisions
- Continuous model performance monitoring

---

## Changelog

### Version 2.0 (Current)
- **Dynamic Scoring**: Removed fixed score patterns
- **Post-Processing Thresholds**: Applied after genuine calculation
- **Improved Calibration**: Better over/under-confidence detection
- **Interview Coverage Awareness**: Don't penalize undiscussed topics

### Version 1.0 (Legacy)
- Fixed score patterns (0.82, 0.62, 0.32)
- Threshold-driven scoring
- Limited calibration adjustment
- Basic component weighting

---

*Last Updated: April 2026*
*Version: 2.0*
*Contact: AI Pipeline Team*