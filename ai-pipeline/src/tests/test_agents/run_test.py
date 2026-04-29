"""
run_test.py
Flexible test runner for the Resume AI Pipeline.

Usage:
    python run_test.py                    # Uses test1.json by default
    python run_test.py test2.json         # Uses specified test file
    python run_test.py --list             # Lists available test files
"""

import asyncio
import json
import logging
import os
import sys
from pathlib import Path
from typing import Dict, Any

# Load environment variables from .env file
from dotenv import load_dotenv

# Load .env from ai-pipeline directory
# Use absolute path from current file location
env_path = Path(__file__).parent.parent.parent.parent / ".env"
if env_path.exists():
    load_dotenv(env_path)
    # Debug: Check if API key is loaded (use logging instead of print)
    api_key = os.getenv('ANTHROPIC_API_KEY')
    if api_key:
        # Will log this after logging is configured
        pass
else:
    # Will log this after logging is configured
    pass

# Add ai-pipeline directory to path so we can import src.*
# We're in ai-pipeline/src/tests/test_agents/, need to go up 3 levels to ai-pipeline/
test_dir = Path(__file__).parent  # test_agents/
tests_dir = test_dir.parent  # tests/
src_dir = tests_dir.parent  # src/
ai_pipeline_dir = src_dir.parent  # ai-pipeline/
sys.path.insert(0, str(ai_pipeline_dir))

#  FIX: Windows console encoding for Unicode characters
if sys.platform.startswith('win'):
    # Set UTF-8 encoding for stdout/stderr to handle Unicode box-drawing characters
    import codecs
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.buffer, 'strict')
    sys.stderr = codecs.getwriter('utf-8')(sys.stderr.buffer, 'strict')

#  FIX: Windows ProactorEventLoop closing bug
# Fix for Windows ProactorEventLoop failing to clean up async connections
if sys.platform.startswith('win'):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    # Suppress SSL transport errors on Windows during cleanup
    def suppress_ssl_errors(loop, context):
        """Suppress SSL transport errors that occur during event loop cleanup on Windows."""
        if 'exception' in context:
            exc = context['exception']
            # Suppress "Event loop is closed" and "socket operation on non-socket" errors
            if isinstance(exc, (RuntimeError, OSError)):
                if 'Event loop is closed' in str(exc) or 'WinError 10038' in str(exc):
                    return
        # Log other exceptions normally
        loop.default_exception_handler(context)
    
    # Set custom exception handler for the event loop
    try:
        loop = asyncio.get_event_loop()
        loop.set_exception_handler(suppress_ssl_errors)
    except RuntimeError:
        pass  # No event loop yet, will be set when asyncio.run() is called

# Updated imports for Azure structure
from src.agents.orchestrator import run_pipeline
from src.db.repository import init_pool

#  FIX: Only configure logging if not already configured (prevents duplicate handlers)
if not logging.getLogger().handlers:
    logging.basicConfig(
        level=logging.INFO,
        format="%(levelname)s | %(name)s | %(message)s",
    )

logger = logging.getLogger(__name__)

# Test data directory
TEST_DATA_DIR = Path(__file__).parent / "test_data"


def list_test_files():
    """List all available test JSON files in the test_data directory."""
    test_files = sorted(TEST_DATA_DIR.glob("test*.json"))
    if not test_files:
        print(f"No test files found in {TEST_DATA_DIR} (looking for test*.json)")
        return []
    
    print("\n Available test files:")
    for i, file in enumerate(test_files, 1):
        print(f"  {i}. {file.name}")
    print()
    return test_files


def load_test_data(filename: str) -> Dict[str, Any]:
    """Load test data from JSON file."""
    # Check if filename is just a name (without path)
    if not os.path.dirname(filename):
        filepath = TEST_DATA_DIR / filename
    else:
        filepath = Path(filename)
    
    if not filepath.exists():
        raise FileNotFoundError(f"Test file not found: {filepath}")
    
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    logger.info(f" Loaded test data from: {filepath}")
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
        
        # Handle both flat list and nested dict formats
        if isinstance(skills, dict):
            # Nested format: {"frontend": ["React", ...], "cloud": ["AWS", ...]}
            all_skills = []
            for category, skill_list in skills.items():
                if isinstance(skill_list, list):
                    all_skills.extend(skill_list)
                else:
                    all_skills.append(str(skill_list))
            lines.append(", ".join(all_skills))
        elif isinstance(skills, list):
            # Flat list format: ["Python", "AWS", ...]
            lines.append(", ".join(skills))
        else:
            # Fallback for unexpected format
            lines.append(str(skills))
    
    return "\n".join(lines)


def format_job_description(jd_data: Dict[str, Any]) -> str:
    """Convert job description JSON to text format."""
    lines = []
    
    if "title" in jd_data:
        lines.append(f"{jd_data['title']}")
        lines.append("")
    
    # Handle both "requirements" and "must_have" keys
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


async def main():
    # Set exception handler for this event loop (Windows SSL cleanup)
    if sys.platform.startswith('win'):
        loop = asyncio.get_event_loop()
        
        def suppress_ssl_errors(loop, context):
            """Suppress SSL transport errors during cleanup on Windows."""
            if 'exception' in context:
                exc = context['exception']
                if isinstance(exc, (RuntimeError, OSError)):
                    if 'Event loop is closed' in str(exc) or 'WinError 10038' in str(exc):
                        return
            loop.default_exception_handler(context)
        
        loop.set_exception_handler(suppress_ssl_errors)
    
    # Parse command line arguments
    if len(sys.argv) > 1:
        arg = sys.argv[1]
        
        if arg in ["--list", "-l"]:
            list_test_files()
            return
        
        if arg in ["--help", "-h"]:
            print(__doc__)
            return
        
        test_file = arg
    else:
        test_file = "test1.json"
    
    print("=" * 80)
    print(f"RESUME AI PIPELINE — Test Run: {test_file}")
    print("=" * 80)
    
    # Load test data
    try:
        test_data = load_test_data(test_file)
    except FileNotFoundError as e:
        print(f"\n Error: {e}")
        print("\nAvailable test files:")
        list_test_files()
        return
    except json.JSONDecodeError as e:
        print(f"\n Error parsing JSON: {e}")
        return
    
    # Extract and format data
    resume_text = format_resume(test_data.get("resume", {}))
    job_description = format_job_description(test_data.get("job_description", {}))
    transcript_text = format_transcript(test_data.get("transcript", {}))
    self_assessment = test_data.get("self_assessment", {})
    question_difficulty = test_data.get("question_difficulty", {})
    
    # Generate application ID from test file name
    application_id = Path(test_file).stem  # e.g., "test1" from "test1.json"
    
    # Display test configuration
    print("\n-- Test Configuration --------------------------------------------------")
    print(f"  Test file       : {test_file}")
    print(f"  Application ID  : {application_id}")
    print(f"  Candidate       : {test_data.get('resume', {}).get('name', 'Unknown')}")
    print(f"  Position        : {test_data.get('job_description', {}).get('title', 'Unknown')}")
    
    if self_assessment:
        print(f"\n  Self-Assessment : {len(self_assessment)} topics")
        for topic, level in list(self_assessment.items())[:3]:
            print(f"    • {topic}: {level}")
        if len(self_assessment) > 3:
            print(f"    ... and {len(self_assessment) - 3} more")
    
    if question_difficulty:
        print(f"\n  Question Difficulty : {len(question_difficulty)} topics")
        for topic, diff in list(question_difficulty.items())[:3]:
            print(f"    • {topic}: {diff}")
        if len(question_difficulty) > 3:
            print(f"    ... and {len(question_difficulty) - 3} more")
    
    # Optionally initialize DB connection pool
    db_enabled = bool(os.environ.get("DATABASE_URL"))
    if db_enabled:
        try:
            init_pool()
            print("\n Database pool initialized")
        except Exception as e:
            print(f"\n  DB init failed ({e}) — running without DB persistence")
            db_enabled = False
    else:
        print("\nℹ  DATABASE_URL not set — DB persistence skipped")
    
    print("\n" + "=" * 80)
    print("Running pipeline...")
    print("=" * 80 + "\n")
    
    # Run the pipeline
    result = await run_pipeline(
        resume_text=resume_text,
        transcript_text=transcript_text,
        job_description=job_description,
        application_id=application_id,
        candidate_self_assessment=self_assessment,
        question_difficulty_map=question_difficulty,
    )
    
    # -- Display Results -------------------------------------------------------------
    print(f"\n{'=' * 80}")
    print("RESULTS")
    print("=" * 80)
    
    print(f"\nGate decision : {result['gate_decision'].upper()}")
    
    # -- JD Match results -----------------------------------------------------------
    jd = result.get("jd_match_result") or {}
    print(f"\n-- JD Matcher (Tier 1) ----------------------------------------------------")
    print(f"  Match score     : {jd.get('match_score', 0):.3f}")
    print(f"  Resume sim      : {jd.get('resume_sim', 0):.3f}")
    print(f"  Skill coverage  : {jd.get('skill_coverage', 0):.3f}")
    
    # Show required vs optional skill breakdown
    required_skills = jd.get('required_skills', [])
    optional_skills = jd.get('optional_skills', [])
    matched_required = jd.get('matched_required', [])
    matched_optional = jd.get('matched_optional', [])
    missing_required = jd.get('missing_required', [])
    
    print(f"\n  Required Skills : {len(matched_required)}/{len(required_skills)} matched")
    if matched_required:
        print(f"     Matched: {', '.join(matched_required[:6])}")
    if missing_required:
        print(f"     Missing: {', '.join(missing_required[:6])}")
    
    if optional_skills:
        print(f"\n  Optional Skills : {len(matched_optional)}/{len(optional_skills)} matched")
        if matched_optional:
            print(f"    + Bonus: {', '.join(matched_optional[:6])}")
    
    # -- Risk Analyzer results ------------------------------------------------------
    risk = result["risk_result"]
    print(f"\n-- Risk Analyzer (Tier 1) --------------------------------------------")
    print(f"  Risk score      : {risk.get('risk_score', 0):.3f}")
    print(f"  Buzzword density: {risk.get('buzzword_density', 0):.3f}")
    print(f"  Vague phrases   : {risk.get('vague_phrase_count', 0)}")
    print(f"  Risk signals    : {len(risk.get('risk_signals', []))}")
    for sig in risk.get("risk_signals", [])[:3]:
        print(f"    [{sig['severity'].upper()}] {sig['risk_type']}: {sig['description'][:60]}")
    
    # -- Agent Outputs ---------------------------------------------------------------
    print(f"\n-- Agent Outputs ------------------------------------------------------")
    
    # Updated agent key mappings for Azure structure:
    # agent_2_output = Consistency Checker (was agent_1)
    # agent_6_output = Depth Analyzer (was agent_2) 
    # agent_4_output = Risk Analyzer (was agent_3)
    # agent_5_output = Career Progression (was agent_4)
    # agent_3_output = Skills Assessor (was agent_5)
    
    agent_2 = result.get("agent_2_output")  # Consistency Checker
    if agent_2:
        print(f"Agent 2 (Consistency): {len(agent_2.get('inconsistencies', []))} flags, {len(agent_2.get('areas_to_probe', []))} probes")
        
    agent_6 = result.get("agent_6_output")  # Depth Analyzer
    if agent_6:
        print(f"Agent 6 (Depth): {len(agent_6.get('topics', []))} topics, overall_depth={agent_6.get('overall_depth', 0):.2f}")
        
    agent_4 = result.get("agent_4_output")  # Risk Analyzer
    if agent_4:
        print(f"Agent 4 (Risk): {len(agent_4.get('risks', []))} risks, credibility={agent_4.get('credibility_score', 0):.2f}")
        
    agent_5 = result.get("agent_5_output")  # Career Progression
    if agent_5:
        cp = agent_5.get('career_progression', {})
        print(f"Agent 5 (Career): trajectory={cp.get('trajectory', 'unknown')}, risk={agent_5.get('trajectory_risk', 'unknown')}")
    
    agent_3 = result.get("agent_3_output")  # Skills Assessor (Final Synthesis)
    if agent_3:
        eval_summary = agent_3.get('evaluation_summary', {})
        print(f"Agent 3 (Skills): decision={eval_summary.get('recommendation', 'unknown')}, score={eval_summary.get('overall_score', 0):.2f}")
    
    # -- Calibration Signals --------------------------------------------------------
    calibration = result.get("calibration_signals") or []
    if calibration:
        print(f"\n-- Calibration Signals (Sandbagging/Overreach) -----------------------")
        print(f"  Total signals: {len(calibration)}")
        for sig in calibration:
            topic = sig.get("topic", "Unknown")
            direction = sig.get("direction", "unknown")
            severity = sig.get("severity", "unknown")
            claimed = sig.get("claimed_level") or "N/A"
            demonstrated = sig.get("demonstrated_level") or "N/A"
            difficulty = sig.get("question_difficulty") or "N/A"
            
            # Color-code the direction
            if direction == "sandbagging":
                marker = "↓"
                desc = "SANDBAGGING"
            elif direction == "overreach":
                marker = "↑"
                desc = "OVERREACH"
            else:
                marker = "="
                desc = "ACCURATE"
            
            print(f"  {marker} [{severity.upper():6}] {topic}")
            print(f"      Claimed: {claimed:15} | Demonstrated: {demonstrated:20} | Question: {difficulty}")
            print(f"      Direction: {desc}")
        
        # Summary
        sandbagging_count = sum(1 for s in calibration if s.get("direction") == "sandbagging")
        overreach_count = sum(1 for s in calibration if s.get("direction") == "overreach")
        accurate_count = sum(1 for s in calibration if s.get("direction") == "accurate")
        
        print(f"\n  Summary:")
        print(f"    Sandbagging (understated): {sandbagging_count}")
        print(f"    Overreach (overstated):    {overreach_count}")
        print(f"    Accurate:                  {accurate_count}")
    
    # -- Final Report ----------------------------------------------------------------
    final = result.get("final_report_json")
    if final:
        print(f"\n-- Final Synthesized Report (Agent 5) --------------------------------")
        decision = final.get("final_decision", {})
        print(f"  Decision  : {decision.get('decision', '').upper()}")
        print(f"  Score     : {final.get('score_breakdown', {}).get('final_score', 0):.2f}")
        print(f"\n  Justification:")
        for str_ in decision.get("justification", {}).get("strengths", [])[:3]:
            print(f"    + {str_}")
        for conc in decision.get("justification", {}).get("concerns", [])[:3]:
            print(f"    - {conc}")
    
    # -- Timing ----------------------------------------------------------------------
    timing = result["timing"]
    print(f"\n-- Timing -------------------------------------------------------------")
    for agent, ms in timing.items():
        print(f"  {agent:<30} {ms:>6} ms")
    total_time = sum(timing.values())
    print(f"  {'TOTAL':<30} {total_time:>6} ms ({total_time/1000:.1f}s)")
    
    # -- Save Results ----------------------------------------------------------------
    output_filename = f"result_{application_id}.json"
    try:
        with open(output_filename, "w", encoding="utf-8") as f:
            json.dump(result, f, indent=2, default=str, ensure_ascii=False)
        
        file_size = os.path.getsize(output_filename)
        print(f"\n Complete result saved to: {output_filename}")
        print(f"  File size: {file_size:,} bytes ({file_size / 1024:.1f} KB)")
    except Exception as e:
        print(f"\n  Failed to save JSON: {e}")
    
    # -- DB output -------------------------------------------------------------------
    if result.get("db_report_id"):
        print(f"\n Persisted to DB: report_id = {result['db_report_id']}")
    elif db_enabled:
        print("\n  DB write was attempted but report_id not returned (check logs)")
    else:
        print("\nℹ  DB persistence skipped")
    
    print("\n" + "=" * 80)
    
    #  FIX: Extended cleanup delay for Windows ProactorEventLoop
    # LiteLLM/HTTPX need time to close socket transports before loop terminates
    await asyncio.sleep(2.0)
    
    #  FIX: Additional cleanup for any remaining async resources
    try:
        import gc
        gc.collect()  # Force garbage collection to clean up any remaining references
    except Exception:
        pass


if __name__ == "__main__":
    #  FIX: Windows Event Loop Policy to prevent ProactorPipe errors
    import sys
    if sys.platform == 'win32':
        import asyncio
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    try:
        asyncio.run(main())
    except RuntimeError as e:
        error_msg = str(e).lower()
        if any(phrase in error_msg for phrase in [
            "event loop is closed", 
            "cannot schedule new futures", 
            "proactorbasepipetransport",
            "ssl transport"
        ]):
            # Suppress common Windows asyncio cleanup errors
            # These occur when HTTP connections close after event loop shutdown
            pass
        else:
            raise
    except KeyboardInterrupt:
        print("\n\n  Test interrupted by user")
    except Exception as e:
        print(f"\n\n Error: {e}")
        import traceback
        traceback.print_exc()
    
    # Give connections time to close gracefully
    import time
    time.sleep(0.1)
