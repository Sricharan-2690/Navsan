#!/usr/bin/env python3
"""
Test script for the migrated Risk Analyzer agent (Tier 1)
"""
import sys
import asyncio
from pathlib import Path

# Add ai-pipeline directory to path so we can import src.*
# We're in ai-pipeline/src/tests/test_agents/, need to go up 3 levels to ai-pipeline/
test_dir = Path(__file__).parent  # test_agents/
tests_dir = test_dir.parent  # tests/
src_dir = tests_dir.parent  # src/
ai_pipeline_dir = src_dir.parent  # ai-pipeline/
sys.path.insert(0, str(ai_pipeline_dir))

async def test_risk_analyzer():
    try:
        from src.agents.risk_analyzer import run_risk_analyzer
        print(' Risk Analyzer imported successfully')
        
        # Test with state that should trigger some risk flags
        resume_text = 'Senior Python developer with 10+ years experience. Led teams of 50+ engineers. Increased performance by 500%. Expert in all technologies. Architected systems for millions of users.'
        transcript_text = 'I have some experience with Python. I worked on a small project. It was okay.'
        job_description = 'Looking for Python developer with leadership experience'
        
        state = {
            'resume_text': resume_text,
            'transcript_text': transcript_text,
            'job_description': job_description,
            # Add preprocessed_inputs to avoid ERROR
            'preprocessed_inputs': {
                'resume_text': resume_text,
                'transcript_text': transcript_text,
                'job_description': job_description
            }
        }
        
        result = await run_risk_analyzer(state)
        print(' Risk Analyzer executed successfully')
        print(f' Result keys: {list(result.keys())}')
        
        # Check Tier 1 results
        if 'tier1_risk_result' in result:
            tier1 = result['tier1_risk_result']
            risk_score = tier1.get('risk_score', 'N/A')
            buzzword_density = tier1.get('buzzword_density', 'N/A')
            vague_phrase_count = tier1.get('vague_phrase_count', 'N/A')
            
            print(f' Risk Score: {risk_score}')
            print(f' Buzzword Density: {buzzword_density}')
            print(f' Vague Phrase Count: {vague_phrase_count}')
            
            # Show detected risks if any
            if 'detected_risks' in tier1:
                risks = tier1['detected_risks']
                print(f'  Detected Risks: {len(risks)}')
                for risk in risks[:3]:  # Show first 3
                    print(f'  - {risk}')
        
        # Check if LLM part was called (should be placeholder)
        if 'agent_4_output' in result:
            print(' LLM analysis: Placeholder (as expected)')
        
        return result
        
    except Exception as e:
        print(f' Risk Analyzer test failed: {e}')
        import traceback
        traceback.print_exc()
        return None

if __name__ == '__main__':
    result = asyncio.run(test_risk_analyzer())
    if result:
        print('\n Risk Analyzer test completed successfully!')
    else:
        print('\n Risk Analyzer test failed!')