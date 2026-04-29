#!/bin/bash
# Test runner script for AI Pipeline

set -e

echo "=================================="
echo "AI Pipeline Test Suite"
echo "=================================="
echo ""

# Activate virtual environment if it exists
if [ -d "venv" ]; then
    source venv/bin/activate
elif [ -d ".venv" ]; then
    source .venv/bin/activate
fi

# Set Python path
export PYTHONPATH="${PYTHONPATH}:$(pwd)"

# Run tests with coverage
echo "Running tests with coverage..."
pytest

# Generate coverage report
echo ""
echo "=================================="
echo "Coverage Summary"
echo "=================================="
coverage report

# Open HTML coverage report (optional)
if [ "$1" == "--html" ]; then
    echo ""
    echo "Opening HTML coverage report..."
    if command -v xdg-open > /dev/null; then
        xdg-open htmlcov/index.html
    elif command -v open > /dev/null; then
        open htmlcov/index.html
    fi
fi

echo ""
echo "=================================="
echo "Tests Complete!"
echo "=================================="
