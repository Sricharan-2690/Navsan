#!/usr/bin/env python3
"""
Test script for the migrated Skills Assessor agent (Agent 3)
Tests final synthesis and scoring - the most critical agent
"""
import sys
import json
import asyncio
from pathlib import Path

# Add ai-pipeline directory to path so we can import src.*
# We're in ai-pipeline/src/tests/test_agents/, need to go up 3 levels to ai-pipeline/
test_dir = Path(__file__).parent  # test_agents/
tests_dir = test_dir.parent  # tests/
src_dir = tests_dir.parent  # src/
ai_pipeline_dir = src_dir.parent  # ai-pipeline/
sys.path.insert(0, str(ai_pipeline_dir))

async def test_skills_assessor():
    try:
        from src.agents.skills_assessor import run_skills_assessor
        print(' Skills Assessor imported successfully')
        
        # Load test data
        test_data_path = Path(__file__).parent / 'test_data' / 'test1.json'
        with open(test_data_path, 'r') as f:
            test_data = json.load(f)
        
        # Prepare state for Skills Assessor (needs outputs from other agents)
        state = {
            'resume_text': json.dumps(test_data['resume']),
            'transcript_text': json.dumps(test_data['transcript']),
            'job_description': json.dumps(test_data['job_description']),
            'preprocessed_inputs': {
                'resume_text': json.dumps(test_data['resume']),
                'transcript_text': json.dumps(test_data['transcript']),
                'job_description': json.dumps(test_data['job_description'])
            },
            # Mock outputs from other agents (for testing)
            'agent_2_output': {
                'inconsistencies': [],
                'overall_consistency_score': 0.85
            },
            'agent_6_output': {
                'topics': [
                    {'topic': 'Python', 'depth_level': 'advanced'},
                    {'topic': 'FastAPI', 'depth_level': 'intermediate'}
                ],
                'overall_depth': 0.75
            },
            'agent_4_output': {
                'risks': [],
                'credibility_score': 0.90
            },
            'agent_5_output': {
                'career_progression': {
                    'trajectory': 'upward',
                    'domain_consistency': 'high'
                },
                'trajectory_risk': 'low'
            },
            'jd_match_result': {
                'match_score': 0.80,
                'matched_skills': ['Python', 'FastAPI', 'PostgreSQL'],
                'missing_skills': ['Kubernetes']
            },
            'calibration_signals': []
        }
        
        print(' Testing Skills Assessor (Final Synthesis)...')
        
        result = await run_skills_assessor(state)
        
        print(' Skills Assessor executed successfully')
        print(f' Result keys: {list(result.keys())}')
        
        # Check output
        if 'agent_3_output' in result:
            output = result['agent_3_output']
            if isinstance(output, dict):
                if 'placeholder' in str(output).lower():
                    print(' LLM analysis: Placeholder (as expected - LLM not configured)')
                    print(' Structure ready for LLM integration')
                    print(' This agent calculates ALL final scores internally')
                else:
                    # Actual result - this is the final report!
                    eval_summary = output.get('evaluation_summary', {})
                    score_breakdown = output.get('score_breakdown', {})
                    final_decision = output.get('final_decision', {})
                    
                    print(f'\n EVALUATION SUMMARY:')
                    print(f'  Recommendation: {eval_summary.get("recommendation", "N/A")}')
                    print(f'  Overall Score: {eval_summary.get("overall_score", "N/A")}')
                    print(f'  Role Fit: {eval_summary.get("role_fit", "N/A")}')
                    
                    print(f'\n SCORE BREAKDOWN:')
                    if score_breakdown:
                        for component, details in score_breakdown.items():
                            if isinstance(details, dict) and 'score' in details:
                                print(f'  {component}: {details["score"]:.3f}')
                    
                    print(f'\n FINAL DECISION:')
                    print(f'  Decision: {final_decision.get("decision", "N/A")}')
                    
                    justification = final_decision.get('justification', {})
                    strengths = justification.get('strengths', [])
                    concerns = justification.get('concerns', [])
                    
                    if strengths:
                        print(f'\n   Strengths ({len(strengths)}):')
                        for strength in strengths[:3]:
                            print(f'    + {strength}')
                    
                    if concerns:
                        print(f'\n    Concerns ({len(concerns)}):')
                        for concern in concerns[:3]:
                            print(f'    - {concern}')
                    
                    # Core skill analysis
                    core_skills = output.get('core_skill_analysis', [])
                    if core_skills:
                        print(f'\n CORE SKILL ANALYSIS ({len(core_skills)} skills):')
                        for skill in core_skills[:3]:
                            print(f'  - {skill.get("skill", "N/A")}: {skill.get("assessment", "N/A")}')
        
        # Check timing
        if 'skills_assessor_time_ms' in result:
            print(f'\n⏱  Execution time: {result["skills_assessor_time_ms"]}ms')
        
        return result
        
    except Exception as e:
        print(f' Skills Assessor test failed: {e}')
        import traceback
        traceback.print_exc()
        return None

if __name__ == '__main__':
    result = asyncio.run(test_skills_assessor())
    if result:
        print('\n Skills Assessor test completed successfully!')
        print(' This is the FINAL SYNTHESIS agent - calculates all scores')
    else:
        print('\n Skills Assessor test failed!')
