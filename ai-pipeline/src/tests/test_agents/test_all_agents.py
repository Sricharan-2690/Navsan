#!/usr/bin/env python3
"""
Master test runner for all migrated agents
Runs all individual agent tests and reports results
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

# Import all test functions
from test_jd_matcher import test_jd_matcher
from test_risk_analyzer import test_risk_analyzer
from test_depth_analyzer import test_depth_analyzer
from test_consistency_checker import test_consistency_checker
from test_career_progression import test_career_progression
from test_skills_assessor import test_skills_assessor


async def run_all_tests():
    """Run all agent tests and collect results."""
    print("=" * 80)
    print("TESTING ALL MIGRATED AGENTS")
    print("=" * 80)
    
    tests = [
        ("JD Matcher (Agent 1)", test_jd_matcher),
        ("Consistency Checker (Agent 2)", test_consistency_checker),
        ("Skills Assessor (Agent 3)", test_skills_assessor),
        ("Risk Analyzer (Agent 4)", test_risk_analyzer),
        ("Career Progression (Agent 5)", test_career_progression),
        ("Depth Analyzer (Agent 6)", test_depth_analyzer),
    ]
    
    results = {}
    
    for agent_name, test_func in tests:
        print(f"\n{'=' * 80}")
        print(f"Testing: {agent_name}")
        print("=" * 80)
        
        try:
            result = await test_func()
            results[agent_name] = {
                "status": "PASS" if result else "FAIL",
                "result": result
            }
        except Exception as e:
            print(f" Exception during test: {e}")
            results[agent_name] = {
                "status": "ERROR",
                "error": str(e)
            }
    
    # Print summary
    print("\n" + "=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    
    passed = 0
    failed = 0
    errors = 0
    
    for agent_name, result in results.items():
        status = result["status"]
        
        if status == "PASS":
            icon = ""
            passed += 1
        elif status == "FAIL":
            icon = ""
            failed += 1
        else:
            icon = ""
            errors += 1
        
        print(f"{icon} {agent_name}: {status}")
    
    print("\n" + "-" * 80)
    print(f"Total: {len(tests)} tests")
    print(f" Passed: {passed}")
    print(f" Failed: {failed}")
    print(f" Errors: {errors}")
    print("=" * 80)
    
    # Overall result
    if passed == len(tests):
        print("\n ALL TESTS PASSED! Migration successful!")
        return True
    else:
        print(f"\n  {failed + errors} test(s) need attention")
        return False


if __name__ == '__main__':
    success = asyncio.run(run_all_tests())
    sys.exit(0 if success else 1)
