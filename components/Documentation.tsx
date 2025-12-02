
import React from 'react';

const Card: React.FC<{ title: string; children: React.ReactNode; className?: string }> = ({ title, children, className }) => (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        <h3 className="text-xl font-semibold text-gray-800 mb-4 border-b pb-2">{title}</h3>
        <div className="prose max-w-none text-gray-700 space-y-4">
            {children}
        </div>
    </div>
);

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <pre className="bg-gray-100 p-3 rounded-md text-sm text-gray-800 overflow-x-auto border border-gray-200 font-mono">
        <code>{children}</code>
    </pre>
);

const Callout: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-red-50 border-l-4 border-red-500 p-4 my-4">
        <h5 className="font-bold text-red-800 text-sm uppercase mb-1">{title}</h5>
        <div className="text-sm text-red-700">{children}</div>
    </div>
);

const Documentation: React.FC = () => {
    return (
        <div className="space-y-8">
            <Card title="Introduction & Core Concepts">
                <p>
                    This Cost & Schedule Risk Analysis (CSRA) tool models the uncertainty inherent in large infrastructure projects. Unlike static spreadsheets, this tool uses <strong>Monte Carlo simulation</strong> to generate thousands of potential project outcomes, helping you determine the appropriate contingency needed to achieve specific confidence levels (e.g., P50, P80).
                </p>
                <p>
                    The tool calculates results in two distinct currencies:
                </p>
                <ul className="list-disc list-inside ml-4">
                    <li><strong>Current Year Dollars (CY $):</strong> The cost of the project if all payments were made today. This isolates pure cost/scope uncertainty.</li>
                    <li><strong>Year of Expenditure Dollars (YOE $):</strong> The cost adjusted for inflation/escalation based on <em>when</em> the money is actually spent.</li>
                </ul>
            </Card>

            <Card title="Step 1: Project Structure (Segments & Phases)">
                <p>
                    The foundation of the model is the Base Cost Estimate. The structure is hierarchical:
                </p>
                <ul className="list-disc list-inside ml-4">
                    <li><strong>Level 1: Segments.</strong> These represent spatial or functional divisions of the project (e.g., "Main Span", "North Approach", "Station A").</li>
                    <li><strong>Level 2: Phases.</strong> These represent specific activities within a segment (e.g., "Design", "Right of Way", "Construction").</li>
                </ul>
                
                <h4 className="font-semibold text-gray-900 mt-4">Design Completion & Uncertainty</h4>
                <p>
                    For every phase, you define a Base Cost Range (Low, Most Likely, High) and a <strong>Design Completion %</strong>. The tool automatically expands the range for less mature designs to account for "unknown unknowns" in the base scope.
                </p>
                <CodeBlock>
                    UncertaintyFactor = 1.0 + (1.5 * (1 - (DesignCompletion / 100)))
                    <br/>
                    <br/>
                    Example: A $10M estimate at 30% design completion.
                    <br/>
                    Factor = 1 + (1.5 * 0.7) = 2.05
                    <br/>
                    The input range is widened by 205% before simulation begins.
                </CodeBlock>
            </Card>

            <Card title="Step 2: Timeline & Escalation (YOE Calculation)">
                <p>
                    Accurate YOE analysis requires specific timing data. You must define the <strong>Start Date</strong> and <strong>End Date</strong> for every Phase.
                </p>
                <h4 className="font-semibold text-gray-900 mt-4">How Escalation is Applied</h4>
                <ol className="list-decimal list-inside ml-4 space-y-2">
                    <li>The user sets a global <strong>Annual Escalation Rate (%)</strong> in the header.</li>
                    <li>For every Phase, the tool calculates the <strong>Midpoint of Expenditure</strong> (halfway between Start and End dates).</li>
                    <li>An escalation factor is calculated: <code>(1 + Rate) ^ YearsToMidpoint</code>.</li>
                    <li>Base Costs and Risks associated with that Phase are multiplied by this factor to convert CY$ to YOE$.</li>
                </ol>

                <Callout title="Critical User Consideration">
                    If you define a Risk but do not link it to a specific <strong>Affected Segment</strong>, the tool cannot know <em>exactly</em> when that risk will occur.
                    <br/><br/>
                    <strong>Default Behavior:</strong> Unlinked risks are assumed to occur at the <strong>Project Midpoint</strong> (halfway through the total Project Duration). To ensure accurate YOE forecasts, link your risks to specific Segments whenever possible.
                </Callout>
            </Card>

            <Card title="Step 3: Systemic Drivers">
                <p>
                    Systemic drivers (e.g., "Market Volatility", "Inflation Uncertainty") allow you to model correlation. Instead of every item varying independently, a Driver forces multiple items to move in the same direction.
                </p>
                <h4 className="font-semibold text-gray-900 mt-4">Two Ways Drivers Affect the Model:</h4>
                <ul className="list-disc list-inside ml-4 space-y-2">
                    <li><strong>On Cost Items (Phases):</strong> The driver acts as a multiplier on the cost. If "Market Volatility" simulates at 1.10, all linked construction phases cost 10% more.</li>
                    <li><strong>On Risk Probability:</strong> The driver acts as a multiplier on the likelihood of an event. If "Weather" simulates at 1.20, a "Flood Event" risk (probability 10%) becomes 12%.</li>
                </ul>
            </Card>
            
            <Card title="Step 4: Risk Register">
                <p>
                    Discrete risks are specific events (e.g., "Permit Delay", "Pile Obstruction").
                </p>
                <ul className="list-disc list-inside ml-4 space-y-2">
                    <li><strong>Affected Segment:</strong> Linking a risk to a Segment tells the simulation <em>when</em> the risk occurs (for YOE) and <em>where</em> schedule delays should apply.</li>
                    <li><strong>Category (Phase):</strong> The system matches the risk's category (e.g., "Construction") to the corresponding Phase within the selected Segment to find the exact timeline.</li>
                </ul>
            </Card>

            <Card title="Step 5: Simulation Order of Operations (The Math)">
                <p>
                    When you click "Run Simulation", the engine performs the following steps for every single iteration (e.g., 10,000 times):
                </p>

                <div className="space-y-6 mt-4 border-l-2 border-gray-200 pl-4">
                    <div>
                        <h5 className="font-bold text-gray-800">1. Simulate Systemic Drivers</h5>
                        <p className="text-sm">Random values are sampled for every defined driver based on their Low/ML/High inputs. If a driver is Time-Based, a separate value is sampled for each year.</p>
                    </div>

                    <div>
                        <h5 className="font-bold text-gray-800">2. Simulate Base Cost (CY & YOE)</h5>
                        <p className="text-sm">For every Phase in the project:</p>
                        <ul className="list-disc list-inside ml-4 text-sm text-gray-600">
                            <li>Sample a value from the Base Cost distribution (PERT/Triangular).</li>
                            <li>Adjust the value based on the Design Completion % (wider range for lower completion).</li>
                            <li>Multiply by the sampled value of any linked Systemic Driver.</li>
                            <li><strong>Result:</strong> Base Cost (CY).</li>
                            <li>Calculate the time difference between Project Start and the Phase Midpoint.</li>
                            <li>Apply the compound Escalation Rate to the CY cost.</li>
                            <li><strong>Result:</strong> Base Cost (YOE).</li>
                        </ul>
                    </div>

                    <div>
                        <h5 className="font-bold text-gray-800">3. Simulate Risk Occurrence</h5>
                        <p className="text-sm">For every Risk in the register:</p>
                        <ul className="list-disc list-inside ml-4 text-sm text-gray-600">
                            <li>Determine Probability. If linked to a Driver, multiply Base Probability * Driver Outcome.</li>
                            <li>Generate a random number (0-1). If Number &lt; Probability, the risk <strong>OCCURS</strong>.</li>
                            <li>Check Dependencies: If Risk A occurs and Risk B is "Mutually Inclusive" on A, Risk B also occurs.</li>
                        </ul>
                    </div>

                    <div>
                        <h5 className="font-bold text-gray-800">4. Calculate Risk Impacts</h5>
                        <p className="text-sm">For every occurred risk:</p>
                        <ul className="list-disc list-inside ml-4 text-sm text-gray-600">
                            <li>Sample the Cost Impact (CY) from its distribution.</li>
                            <li>Sample the Schedule Impact (Months) from its distribution.</li>
                            <li><strong>Timing Lookup:</strong> Find the midpoint of the Phase matching the Risk's [Segment] + [Category]. If no match, use Project Midpoint.</li>
                            <li>Apply compound Escalation Rate to Cost Impact (CY) based on that timing.</li>
                            <li><strong>Result:</strong> Risk Impact (YOE).</li>
                        </ul>
                    </div>

                    <div>
                        <h5 className="font-bold text-gray-800">5. Calculate Schedule Delay</h5>
                        <ul className="list-disc list-inside ml-4 text-sm text-gray-600">
                            <li>Add specific risk delays to their specific Phases.</li>
                            <li>Recalculate the project Critical Path (based on the new Phase End Dates).</li>
                            <li>Determine total project slippage vs. the original finish date.</li>
                        </ul>
                    </div>
                </div>
            </Card>
            
            <Card title="Step 6: Understanding the Results">
                 <h4 className="font-semibold text-gray-900">Joint Confidence Level (JCL)</h4>
                 <p>
                    The scatter plot shows every iteration as a dot. The <strong>P80</strong> lines divide the chart. The area in the bottom-left represents outcomes that are <em>within</em> both budget and schedule at an 80% confidence level.
                 </p>
                 <h4 className="font-semibold text-gray-900 mt-2">Contingency Attribution</h4>
                 <p>
                    The dashboard splits contingency into "Base Cost Uncertainty" and "Event-Based Risks".
                 </p>
                 <ul className="list-disc list-inside ml-4">
                     <li>If <strong>Base Cost Uncertainty</strong> is high, you need to further define your design (increase Design Completion %).</li>
                     <li>If <strong>Event-Based Risks</strong> is high, you need to mitigate specific items in your Risk Register.</li>
                 </ul>
            </Card>
        </div>
    );
};

export default Documentation;