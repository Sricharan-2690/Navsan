#!/usr/bin/env python3
"""
Test script for the migrated Career Progression agent (Agent 5)
Tests career trajectory and domain consistency analysis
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

async def test_career_progression():
    try:
        from src.agents.career_progression import run_career_progression
        print(' Career Progression imported successfully')
        
        # Load test data
        test_data_path = Path(__file__).parent / 'test_data' / 'test1.json'
        with open(test_data_path, 'r') as f:
            test_data = json.load(f)
        
        # Prepare state for Career Progression
        state = {
            'resume_text': json.dumps(test_data['resume']),
            'transcript_text': json.dumps(test_data['transcript']),
            'job_description': json.dumps(test_data['job_description']),
            'preprocessed_inputs': {
                'resume_text': json.dumps(test_data['resume']),
                'transcript_text': json.dumps(test_data['transcript']),
                'job_description': json.dumps(test_data['job_description']),
                'timeline': test_data.get('resume', {}).get('experience', [])
            }
        }
        
        print(' Testing Career Progression...')
        
        result = await run_career_progression(state)
        
        print(' Career Progression executed successfully')
        print(f' Result keys: {list(result.keys())}')
        
        # Check output
        if 'agent_5_output' in result:
            output = result['agent_5_output']
            if isinstance(output, dict):
                if 'placeholder' in str(output).lower():
                    print(' LLM analysis: Placeholder (as expected - LLM not configured)')
                    print(' Structure ready for LLM integration')
                else:
                    # Actual result
                    career_prog = output.get('career_progression', {})
                    trajectory = career_prog.get('trajectory', 'N/A')
                    domain_consistency = career_prog.get('domain_consistency', 'N/A')
                    trajectory_risk = output.get('trajectory_risk', 'N/A')
                    
                    print(f' Trajectory: {trajectory}')
                    print(f' Domain Consistency: {domain_consistency}')
                    print(f'  Trajectory Risk: {trajectory_risk}')
                    
                    # Show role progression
                    role_progression = career_prog.get('role_progression', [])
                    if role_progression:
                        print(f'\n Role Progression ({len(role_progression)} roles):')
                        for role in role_progression[:3]:
                            print(f'  - {role.get("role", "N/A")} at {role.get("company", "N/A")}')
                            print(f'    Level: {role.get("level", "N/A")}, Growth: {role.get("growth_indicator", "N/A")}')
                    
                    # Show domain shifts
                    domain_shifts = career_prog.get('domain_shifts', [])
                    if domain_shifts:
                        print(f'\n Domain Shifts ({len(domain_shifts)}):')
                        for shift in domain_shifts[:2]:
                            print(f'  - From {shift.get("from_domain", "N/A")} to {shift.get("to_domain", "N/A")}')
                            print(f'    Reason: {shift.get("reason", "N/A")}')
        
        # Check timing
        if 'career_progression_time_ms' in result:
            print(f'\n⏱  Execution time: {result["career_progression_time_ms"]}ms')
        
        return result
        
    except Exception as e:
        print(f' Career Progression test failed: {e}')
        import traceback
        traceback.print_exc()
        return None

if __name__ == '__main__':
    result = asyncio.run(test_career_progression())
    if result:
        print('\n Career Progression test completed successfully!')
    else:
        print('\n Career Progression test failed!')
