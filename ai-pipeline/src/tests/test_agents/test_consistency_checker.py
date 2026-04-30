#!/usr/bin/env python3
"""
Test script for the migrated Consistency Checker agent (Agent 2)
Tests resume vs interview transcript consistency analysis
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

async def test_consistency_checker():
    try:
        from src.agents.consistency_checker import run_consistency_checker
        print(' Consistency Checker imported successfully')
        
        # Load test data
        test_data_path = Path(__file__).parent / 'test_data' / 'test1.json'
        with open(test_data_path, 'r') as f:
            test_data = json.load(f)
        
        # Prepare state for Consistency Checker
        state = {
            'resume_text': json.dumps(test_data['resume']),
            'transcript_text': json.dumps(test_data['transcript']),
            'job_description': json.dumps(test_data['job_description']),
            'preprocessed_inputs': {
                'resume_text': json.dumps(test_data['resume']),
                'transcript_text': json.dumps(test_data['transcript']),
                'job_description': json.dumps(test_data['job_description'])
            }
        }
        
        print(' Testing Consistency Checker...')
        
        result = await run_consistency_checker(state)
        
        print(' Consistency Checker executed successfully')
        print(f' Result keys: {list(result.keys())}')
        
        # Check output
        if 'agent_2_output' in result:
            output = result['agent_2_output']
            if isinstance(output, dict):
                if 'placeholder' in str(output).lower():
                    print(' LLM analysis: Placeholder (as expected - LLM not configured)')
                    print(' Structure ready for LLM integration')
                else:
                    # Actual result
                    inconsistencies = output.get('inconsistencies', [])
                    areas_to_probe = output.get('areas_to_probe', [])
                    overall_consistency = output.get('overall_consistency_score', 'N/A')
                    
                    print(f' Overall Consistency: {overall_consistency}')
                    print(f'  Inconsistencies Found: {len(inconsistencies)}')
                    print(f' Areas to Probe: {len(areas_to_probe)}')
                    
                    if inconsistencies:
                        print('\n  Sample Inconsistencies:')
                        for inc in inconsistencies[:3]:
                            print(f'  - {inc.get("description", "N/A")} (severity: {inc.get("severity", "N/A")})')
                    
                    if areas_to_probe:
                        print('\n Sample Areas to Probe:')
                        for area in areas_to_probe[:3]:
                            print(f'  - {area.get("topic", "N/A")}: {area.get("reason", "N/A")}')
        
        # Check timing
        if 'consistency_checker_time_ms' in result:
            print(f'\n⏱  Execution time: {result["consistency_checker_time_ms"]}ms')
        
        return result
        
    except Exception as e:
        print(f' Consistency Checker test failed: {e}')
        import traceback
        traceback.print_exc()
        return None

if __name__ == '__main__':
    result = asyncio.run(test_consistency_checker())
    if result:
        print('\n Consistency Checker test completed successfully!')
    else:
        print('\n Consistency Checker test failed!')
