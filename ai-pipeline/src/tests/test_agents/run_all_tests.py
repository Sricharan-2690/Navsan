#!/usr/bin/env python3
"""
Batch test runner for all test cases.

Runs all test files (test1.json through test9.json) and collects results.
"""

import asyncio
import json
import logging
import os
import sys
import time
from pathlib import Path
from typing import Dict, Any, List

# Load environment variables from .env file
from dotenv import load_dotenv

# Load .env from ai-pipeline directory
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(env_path)

# Add ai-pipeline directory to path
sys.path.insert(0, str(Path(__file__).parent))

#  FIX: Windows console encoding for Unicode characters
if sys.platform.startswith('win'):
    import codecs
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.buffer, 'strict')
    sys.stderr = codecs.getwriter('utf-8')(sys.stderr.buffer, 'strict')

#  FIX: Windows ProactorEventLoop closing bug
if sys.platform.startswith('win'):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

# Updated imports for Azure structure
from src.agents.orchestrator import run_pipeline

# Configure logging to be less verbose for batch runs
logging.basicConfig(
    level=logging.WARNING,  # Only show warnings and errors
    format="%(levelname)s | %(name)s | %(message)s",
)

logger = logging.getLogger(__name__)

# Test data directory
TEST_DATA_DIR = Path(__file__).parent / "src" / "tests" / "test_agents" / "test_data"


def load_test_data(filename: str) -> Dict[str, Any]:
    """Load test data from JSON file."""
    filepath = TEST_DATA_DIR / filename
    
    if not filepath.exists():
        raise FileNotFoundError(f"Test file not found: {filepath}")
    
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    return data


def format_resume(resume_data: Dict[str, Any]) -> str:
    """Convert resume JSON to text format."""
    lines = []
    
    # Header
    if "name" in resume_data:
        lines.append(f"{resume_data['name']}")
    if "title" in resume_data:
        lines.append(f"{resume_data['title']}")
    if "experience_years" in resume_data:
        lines.append(f"{resume_data['experience_years']} years of experience")
    lines.append("")
    
    # Summary
    if "summary" in resume_data:
        lines.append(resume_data["summary"])
        lines.append("")
    
    # Experience
    if "experience" in resume_data:
        lines.append("EXPERIENCE:")
        for exp in resume_data["experience"]:
            lines.append(f"\n{exp.get('role', 'Role')} | {exp.get('company', 'Company')} ({exp.get('duration', 'Duration')})")
            for detail in exp.get("details", []):
                lines.append(f"  • {detail}")
        lines.append("")
    
    # Skills
    if "skills" in resume_data:
        lines.append("SKILLS:")
        skills = resume_data["skills"]
        
        if isinstance(skills, dict):
            all_skills = []
            for category, skill_list in skills.items():
                if isinstance(skill_list, list):
                    all_skills.extend(skill_list)
                else:
                    all_skills.append(str(skill_list))
            lines.append(", ".join(all_skills))
        elif isinstance(skills, list):
            lines.append(", ".join(skills))
        else:
            lines.append(str(skills))
    
    return "\n".join(lines)


def format_job_description(jd_data: Dict[str, Any]) -> str:
    """Convert job description JSON to text format."""
    lines = []
    
    if "title" in jd_data:
        lines.append(f"{jd_data['title']}")
        lines.append("")
    
    requirements = jd_data.get("requirements") or jd_data.get("must_have") or []
    if requirements:
        lines.append("Required:")
        for req in requirements:
            lines.append(f"  • {req}")
        lines.append("")
    
    if "nice_to_have" in jd_data:
        lines.append("Nice to have:")
        for nice in jd_data["nice_to_have"]:
            lines.append(f"  • {nice}")
    
    return "\n".join(lines)


def format_transcript(transcript_data: Dict[str, Any]) -> str:
    """Convert transcript JSON to text format."""
    lines = []
    
    for qa in transcript_data.get("questions", []):
        lines.append(f"Interviewer: {qa.get('question', '')}")
        lines.append(f"Candidate: {qa.get('answer', '')}")
        lines.append("")
    
    return "\n".join(lines)


async def run_single_test(test_file: str) -> Dict[str, Any]:
    """Run a single test and return results."""
    start_time = time.time()
    
    try:
        # Load test data
        test_data = load_test_data(test_file)
        
        # Extract and format data
        resume_text = format_resume(test_data.get("resume", {}))
        job_description = format_job_description(test_data.get("job_description", {}))
        transcript_text = format_transcript(test_data.get("transcript", {}))
        self_assessment = test_data.get("self_assessment", {})
        question_difficulty = test_data.get("question_difficulty", {})
        
        # Generate application ID from test file name
        application_id = Path(test_file).stem
        
        # Run the pipeline
        result = await run_pipeline(
            resume_text=resume_text,
            transcript_text=transcript_text,
            job_description=job_description,
            application_id=application_id,
            candidate_self_assessment=self_assessment,
            question_difficulty_map=question_difficulty,
        )
        
        # Calculate execution time
        execution_time = time.time() - start_time
        
        # Extract key metrics
        gate_decision = result.get("gate_decision", "unknown")
        pipeline_status = result.get("pipeline_status", "unknown")
        total_time_ms = result.get("timing", {}).get("total_time_ms", 0)
        
        # Extract final score if available
        final_report = result.get("final_report_json", {})
        evaluation_summary = final_report.get("evaluation_summary", {})
        overall_score = evaluation_summary.get("overall_score", 0.0)
        recommendation = evaluation_summary.get("recommendation", "unknown")
        
        # Save result to file
        output_filename = f"result_{application_id}.json"
        with open(output_filename, "w", encoding="utf-8") as f:
            json.dump(result, f, indent=2, default=str, ensure_ascii=False)
        
        return {
            "status": "SUCCESS",
            "test_file": test_file,
            "candidate": test_data.get("resume", {}).get("name", "Unknown"),
            "gate_decision": gate_decision,
            "pipeline_status": str(pipeline_status),
            "recommendation": recommendation,
            "overall_score": overall_score,
            "execution_time_s": round(execution_time, 1),
            "pipeline_time_ms": total_time_ms,
            "output_file": output_filename,
            "result_keys": len(result.keys()),
            "has_aliases": all(key in result for key in [
                "jd_matcher_output", "consistency_checker_output", 
                "skills_assessor_output", "risk_analyzer_output",
                "career_progression_output", "depth_analyzer_output"
            ])
        }
        
    except Exception as e:
        execution_time = time.time() - start_time
        
        return {
            "status": "ERROR",
            "test_file": test_file,
            "error": str(e),
            "execution_time_s": round(execution_time, 1)
        }


async def run_all_tests():
    """Run all test files and collect results."""
    print("=" * 100)
    print("BATCH TEST RUNNER - ALL TEST CASES")
    print("=" * 100)
    
    # Find all test files
    test_files = sorted([f for f in os.listdir(TEST_DATA_DIR) if f.startswith("test") and f.endswith(".json")])
    
    if not test_files:
        print(" No test files found in test_data directory")
        return False
    
    print(f"Found {len(test_files)} test files: {', '.join(test_files)}")
    print(f"Output directory: {Path.cwd()}")
    
    # Check environment
    api_key = os.getenv('ANTHROPIC_API_KEY')
    if not api_key:
        print("  WARNING: ANTHROPIC_API_KEY not found in environment")
    else:
        print(" ANTHROPIC_API_KEY configured")
    
    print("\n" + "=" * 100)
    print("RUNNING TESTS...")
    print("=" * 100)
    
    results = []
    total_start_time = time.time()
    
    for i, test_file in enumerate(test_files, 1):
        print(f"\n[{i}/{len(test_files)}] Running {test_file}...")
        
        result = await run_single_test(test_file)
        results.append(result)
        
        # Print immediate result
        if result["status"] == "SUCCESS":
            print(f"   {result['candidate']} | {result['gate_decision']} | {result['recommendation']} | {result['execution_time_s']}s")
        else:
            print(f"   FAILED: {result['error']}")
    
    total_execution_time = time.time() - total_start_time
    
    # Print detailed summary
    print("\n" + "=" * 100)
    print("BATCH TEST RESULTS")
    print("=" * 100)
    
    successful_tests = [r for r in results if r["status"] == "SUCCESS"]
    failed_tests = [r for r in results if r["status"] == "ERROR"]
    
    # Success summary
    if successful_tests:
        print(f"\n SUCCESSFUL TESTS ({len(successful_tests)}):")
        print("-" * 100)
        print(f"{'Test':<12} {'Candidate':<20} {'Gate':<10} {'Recommendation':<12} {'Score':<6} {'Time':<8} {'Aliases':<8}")
        print("-" * 100)
        
        for result in successful_tests:
            aliases_check = "" if result.get("has_aliases", False) else ""
            print(f"{result['test_file']:<12} {result['candidate'][:19]:<20} {result['gate_decision']:<10} "
                  f"{result['recommendation']:<12} {result['overall_score']:<6.2f} {result['execution_time_s']:<8}s {aliases_check:<8}")
    
    # Error summary
    if failed_tests:
        print(f"\n FAILED TESTS ({len(failed_tests)}):")
        print("-" * 100)
        for result in failed_tests:
            print(f"{result['test_file']}: {result['error']}")
    
    # Statistics
    print(f"\n STATISTICS:")
    print("-" * 100)
    print(f"Total tests: {len(test_files)}")
    print(f"Successful: {len(successful_tests)}")
    print(f"Failed: {len(failed_tests)}")
    print(f"Success rate: {len(successful_tests)/len(test_files)*100:.1f}%")
    print(f"Total execution time: {total_execution_time:.1f}s")
    
    if successful_tests:
        avg_time = sum(r["execution_time_s"] for r in successful_tests) / len(successful_tests)
        avg_pipeline_time = sum(r["pipeline_time_ms"] for r in successful_tests) / len(successful_tests)
        print(f"Average test time: {avg_time:.1f}s")
        print(f"Average pipeline time: {avg_pipeline_time:.0f}ms")
        
        # Gate decisions
        gate_decisions = {}
        recommendations = {}
        for result in successful_tests:
            gate = result["gate_decision"]
            rec = result["recommendation"]
            gate_decisions[gate] = gate_decisions.get(gate, 0) + 1
            recommendations[rec] = recommendations.get(rec, 0) + 1
        
        print(f"\nGate decisions: {dict(gate_decisions)}")
        print(f"Recommendations: {dict(recommendations)}")
        
        # Alias verification
        alias_count = sum(1 for r in successful_tests if r.get("has_aliases", False))
        print(f"Tests with all aliases: {alias_count}/{len(successful_tests)}")
    
    print("\n" + "=" * 100)
    
    if len(successful_tests) == len(test_files):
        print(" ALL TESTS PASSED! System is fully operational!")
        return True
    else:
        print(f"  {len(failed_tests)} test(s) failed. Check errors above.")
        return False


if __name__ == '__main__':
    try:
        success = asyncio.run(run_all_tests())
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\n  Batch test interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\n Batch test failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)