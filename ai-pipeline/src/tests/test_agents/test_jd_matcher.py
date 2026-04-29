#!/usr/bin/env python3
"""
Test script for the migrated JD Matcher agent
"""
import sys
import json
import asyncio
import time
from pathlib import Path

# Add ai-pipeline directory to path so we can import src.*
# We're in ai-pipeline/src/tests/test_agents/, need to go up 3 levels to ai-pipeline/
test_dir = Path(__file__).parent  # test_agents/
tests_dir = test_dir.parent  # tests/
src_dir = tests_dir.parent  # src/
ai_pipeline_dir = src_dir.parent  # ai-pipeline/
sys.path.insert(0, str(ai_pipeline_dir))

async def test_jd_matcher():
    try:
        # Load test data
        from pathlib import Path
        test_data_path = Path(__file__).parent / 'test_data' / 'test1.json'
        with open(test_data_path, 'r') as f:
            test_data = json.load(f)

        # Prepare state for JD Matcher
        state = {
            'resume_text': json.dumps(test_data['resume']),
            'transcript_text': json.dumps(test_data['transcript']),
            'job_description': json.dumps(test_data['job_description'])
        }

        from src.agents.jd_matcher import run_jd_matcher
        
        print(' Testing JD Matcher...')
        start_time = time.time()
        
        result = await run_jd_matcher(state)
        
        end_time = time.time()
        
        print(f' JD Matcher completed in {(end_time - start_time)*1000:.0f}ms')
        
        # Extract results safely
        jd_result = result['jd_match_result']
        match_score = jd_result['match_score']
        matched_skills = jd_result['matched_skills']
        missing_skills = jd_result['missing_skills']
        skill_coverage = jd_result['skill_coverage']
        
        print(f' Match Score: {match_score:.3f}')
        print(f' Matched Skills: {len(matched_skills)}')
        print(f' Missing Skills: {len(missing_skills)}')
        print(f' Skill Coverage: {skill_coverage:.3f}')
        
        # Show some details
        print('\n Matched Skills:')
        for skill in matched_skills[:5]:  # Show first 5
            print(f'   {skill}')
        
        if missing_skills:
            print('\n Missing Skills:')
            for skill in missing_skills[:3]:  # Show first 3
                print(f'   {skill}')
        
        return result
        
    except Exception as e:
        print(f' JD Matcher test failed: {e}')
        import traceback
        traceback.print_exc()
        return None

if __name__ == '__main__':
    result = asyncio.run(test_jd_matcher())
    if result:
        print('\n JD Matcher test completed successfully!')
    else:
        print('\n JD Matcher test failed!')