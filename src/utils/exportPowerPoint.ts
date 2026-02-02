import pptxgen from 'pptxgenjs';

interface ExportData {
  coaName: string;
  unitDesignation?: string;
  totalRuns: number;
  successRate: number;
  avgCompletionTime: number;
  avgFriendlyLosses: number;
  robustness: number;
  variance: number;
  failureModes: Array<{ description: string; frequency: number }>;
  sensitivities: Array<{ variable: string; impact: number; criticality: string }>;
  insights: string[];
  nodeFailures?: Array<{
    nodeName: string;
    totalFailures: number;
    failureRate: number;
    byType: {
      casualties: number;
      fuel: number;
      ammo: number;
      time: number;
      blocked: number;
    };
  }>;
  // Success analysis data
  successAnalysis?: {
    totalSuccesses: number;
    avgCompletionTimeOnSuccess: number;
    avgLossesOnSuccess: number;
    successCorrelations: Array<{
      factor: string;
      factorDisplayName: string;
      correlationStrength: number;
      interpretation: string;
    }>;
    routeSuccessRates: Array<{
      routeDescription: string;
      successRate: number;
      timesUsed: number;
    }>;
    successInsights: string[];
    luckFactors: Array<{
      factor: string;
      frequency: number;
      impactOnSuccess: number;
    }>;
  };
}

interface ExportOptions {
  includeFailureMap?: boolean;
  includeRecommendations?: boolean;
  classification?: string;
}

/**
 * Export COA analysis results to PowerPoint
 */
export async function exportCOASummarySlide(
  data: ExportData,
  options: ExportOptions = {}
): Promise<void> {
  const pptx = new pptxgen();

  // Set presentation properties
  pptx.author = 'COA Analysis Tool';
  pptx.title = `${data.coaName} Analysis`;
  pptx.subject = 'Monte Carlo COA Analysis Results';

  // Create title slide
  const titleSlide = pptx.addSlide();
  addTitleSlide(titleSlide, data, options);

  // Create summary slide
  const summarySlide = pptx.addSlide();
  addSummarySlide(summarySlide, data, options);

  // Create failure modes slide
  const failureSlide = pptx.addSlide();
  addFailureModesSlide(failureSlide, data, options);

  // Create success analysis slide if data is available
  if (data.successAnalysis && data.successAnalysis.totalSuccesses > 0) {
    const successSlide = pptx.addSlide();
    addSuccessAnalysisSlide(successSlide, data, options);
  }

  // Create sensitivities slide
  const sensitivitySlide = pptx.addSlide();
  addSensitivitiesSlide(sensitivitySlide, data, options);

  // Create failure locations slide if data is available
  if (options.includeFailureMap && data.nodeFailures && data.nodeFailures.length > 0) {
    const failureMapSlide = pptx.addSlide();
    addFailureLocationsSlide(failureMapSlide, data, options);
  }

  // Create recommendations slide
  if (options.includeRecommendations && data.insights.length > 0) {
    const recommendationsSlide = pptx.addSlide();
    addRecommendationsSlide(recommendationsSlide, data, options);
  }

  // Save the file
  const filename = `${data.coaName.replace(/\s+/g, '_')}_Analysis_${new Date().toISOString().split('T')[0]}.pptx`;
  await pptx.writeFile({ fileName: filename });
}

/**
 * Export multiple COAs to a single PowerPoint for comparison
 */
export async function exportMultipleCOAs(
  coaData: ExportData[],
  options: ExportOptions = {}
): Promise<void> {
  const pptx = new pptxgen();

  pptx.author = 'COA Analysis Tool';
  pptx.title = 'COA Comparison Analysis';
  pptx.subject = 'Monte Carlo COA Analysis Results';

  // Create title slide
  const titleSlide = pptx.addSlide();
  addComparisonTitleSlide(titleSlide, coaData, options);

  // Create comparison overview slide
  const comparisonSlide = pptx.addSlide();
  addComparisonOverviewSlide(comparisonSlide, coaData, options);

  // Add individual COA slides
  for (const data of coaData) {
    const summarySlide = pptx.addSlide();
    addSummarySlide(summarySlide, data, options);

    const failureSlide = pptx.addSlide();
    addFailureModesSlide(failureSlide, data, options);
  }

  // Save the file
  const filename = `COA_Comparison_Analysis_${new Date().toISOString().split('T')[0]}.pptx`;
  await pptx.writeFile({ fileName: filename });
}

// Slide color constants
const COLORS = {
  primary: '1e3a5f',
  secondary: '2563eb',
  success: '16a34a',
  warning: 'ca8a04',
  danger: 'dc2626',
  text: '1f2937',
  lightText: '6b7280',
  background: 'f8fafc',
  border: 'e2e8f0',
};

function addClassificationBanner(
  slide: pptxgen.Slide,
  classification?: string
): void {
  if (!classification) return;

  const color = classification.toUpperCase().includes('SECRET')
    ? COLORS.danger
    : classification.toUpperCase().includes('CONFIDENTIAL')
    ? COLORS.warning
    : COLORS.primary;

  slide.addText(classification.toUpperCase(), {
    x: 0,
    y: 0,
    w: '100%',
    h: 0.3,
    fill: { color },
    color: 'ffffff',
    fontSize: 10,
    bold: true,
    align: 'center',
  });

  slide.addText(classification.toUpperCase(), {
    x: 0,
    y: 5.2,
    w: '100%',
    h: 0.3,
    fill: { color },
    color: 'ffffff',
    fontSize: 10,
    bold: true,
    align: 'center',
  });
}

function addTitleSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText('COA Analysis Results', {
    x: 0.5,
    y: 1.5 + yOffset,
    w: 9,
    h: 1,
    fontSize: 36,
    bold: true,
    color: COLORS.primary,
  });

  slide.addText(data.coaName, {
    x: 0.5,
    y: 2.5 + yOffset,
    w: 9,
    h: 0.8,
    fontSize: 28,
    color: COLORS.secondary,
  });

  if (data.unitDesignation) {
    slide.addText(data.unitDesignation, {
      x: 0.5,
      y: 3.3 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 18,
      color: COLORS.lightText,
    });
  }

  slide.addText(`Monte Carlo Analysis: ${data.totalRuns} Iterations`, {
    x: 0.5,
    y: 4.2 + yOffset,
    w: 9,
    h: 0.4,
    fontSize: 14,
    color: COLORS.lightText,
  });

  slide.addText(`Generated: ${new Date().toLocaleDateString()}`, {
    x: 0.5,
    y: 4.6 + yOffset,
    w: 9,
    h: 0.4,
    fontSize: 12,
    color: COLORS.lightText,
  });
}

function addSummarySlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  // Title
  slide.addText(`${data.coaName} - Summary`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  // Key metrics boxes
  const metrics = [
    {
      label: 'Success Rate',
      value: `${(data.successRate * 100).toFixed(0)}%`,
      color: data.successRate >= 0.7 ? COLORS.success : data.successRate >= 0.4 ? COLORS.warning : COLORS.danger,
    },
    {
      label: 'Avg Completion',
      value: `${data.avgCompletionTime.toFixed(1)}h`,
      color: COLORS.secondary,
    },
    {
      label: 'Avg Losses',
      value: `${data.avgFriendlyLosses.toFixed(0)}%`,
      color: data.avgFriendlyLosses <= 20 ? COLORS.success : data.avgFriendlyLosses <= 40 ? COLORS.warning : COLORS.danger,
    },
    {
      label: 'Robustness',
      value: `${(data.robustness * 100).toFixed(0)}%`,
      color: COLORS.secondary,
    },
  ];

  metrics.forEach((metric, i) => {
    const x = 0.5 + i * 2.4;

    // Box background
    slide.addShape('rect', {
      x,
      y: 1.1 + yOffset,
      w: 2.2,
      h: 1.2,
      fill: { color: COLORS.background },
      line: { color: COLORS.border, width: 1 },
    });

    // Metric value
    slide.addText(metric.value, {
      x,
      y: 1.2 + yOffset,
      w: 2.2,
      h: 0.7,
      fontSize: 28,
      bold: true,
      color: metric.color,
      align: 'center',
    });

    // Metric label
    slide.addText(metric.label, {
      x,
      y: 1.9 + yOffset,
      w: 2.2,
      h: 0.4,
      fontSize: 11,
      color: COLORS.lightText,
      align: 'center',
    });
  });

  // Iterations info
  slide.addText(`Based on ${data.totalRuns} Monte Carlo iterations`, {
    x: 0.5,
    y: 2.5 + yOffset,
    w: 9,
    h: 0.3,
    fontSize: 10,
    color: COLORS.lightText,
    italic: true,
  });

  // Key insights
  if (data.insights.length > 0) {
    slide.addText('Key Insights', {
      x: 0.5,
      y: 3.0 + yOffset,
      w: 9,
      h: 0.4,
      fontSize: 16,
      bold: true,
      color: COLORS.primary,
    });

    const insightsText = data.insights
      .slice(0, 5)
      .map((insight) => ({ text: `\u2022 ${insight}`, options: { bullet: false } }));

    slide.addText(insightsText, {
      x: 0.5,
      y: 3.4 + yOffset,
      w: 9,
      h: 1.8,
      fontSize: 12,
      color: COLORS.text,
      valign: 'top',
    });
  }
}

function addFailureModesSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText(`${data.coaName} - Failure Modes`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  if (data.failureModes.length === 0) {
    slide.addText('No significant failure modes identified', {
      x: 0.5,
      y: 2.5 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 14,
      color: COLORS.lightText,
      align: 'center',
    });
    return;
  }

  // Table header
  const tableData: pptxgen.TableRow[] = [
    [
      { text: 'Failure Mode', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Frequency', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
    ],
  ];

  // Table rows
  data.failureModes.slice(0, 8).forEach((mode) => {
    tableData.push([
      { text: mode.description, options: { color: COLORS.text } },
      { text: `${(mode.frequency * 100).toFixed(1)}%`, options: { color: COLORS.text, align: 'center' } },
    ]);
  });

  slide.addTable(tableData, {
    x: 0.5,
    y: 1.1 + yOffset,
    w: 9,
    colW: [7, 2],
    fontSize: 11,
    border: { color: COLORS.border, pt: 0.5 },
    fill: { color: 'ffffff' },
  });
}

function addSensitivitiesSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText(`${data.coaName} - Critical Variables`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  const criticalVars = data.sensitivities
    .filter((s) => s.criticality === 'critical' || s.criticality === 'high')
    .slice(0, 8);

  if (criticalVars.length === 0) {
    slide.addText('No critical variables identified', {
      x: 0.5,
      y: 2.5 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 14,
      color: COLORS.lightText,
      align: 'center',
    });
    return;
  }

  const tableData: pptxgen.TableRow[] = [
    [
      { text: 'Variable', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Criticality', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Impact', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
    ],
  ];

  criticalVars.forEach((sens) => {
    const criticalityColor = sens.criticality === 'critical' ? COLORS.danger : COLORS.warning;
    const impactColor = sens.impact > 0 ? COLORS.success : COLORS.danger;

    tableData.push([
      { text: sens.variable, options: { color: COLORS.text } },
      { text: sens.criticality.toUpperCase(), options: { color: criticalityColor, bold: true, align: 'center' } },
      { text: `${sens.impact > 0 ? '+' : ''}${(sens.impact * 100).toFixed(0)}%`, options: { color: impactColor, align: 'center' } },
    ]);
  });

  slide.addTable(tableData, {
    x: 0.5,
    y: 1.1 + yOffset,
    w: 9,
    colW: [5, 2, 2],
    fontSize: 11,
    border: { color: COLORS.border, pt: 0.5 },
    fill: { color: 'ffffff' },
  });
}

function addFailureLocationsSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText(`${data.coaName} - Failure Locations`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  if (!data.nodeFailures || data.nodeFailures.length === 0) {
    slide.addText('No location-specific failures recorded', {
      x: 0.5,
      y: 2.5 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 14,
      color: COLORS.lightText,
      align: 'center',
    });
    return;
  }

  const tableData: pptxgen.TableRow[] = [
    [
      { text: 'Location', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Total', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Rate', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'CAS', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'FUEL', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'AMMO', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'TIME', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
    ],
  ];

  data.nodeFailures.slice(0, 10).forEach((node) => {
    tableData.push([
      { text: node.nodeName, options: { color: COLORS.text } },
      { text: node.totalFailures.toString(), options: { color: COLORS.text, align: 'center' } },
      { text: `${(node.failureRate * 100).toFixed(1)}%`, options: { color: COLORS.text, align: 'center' } },
      { text: node.byType.casualties > 0 ? node.byType.casualties.toString() : '-', options: { color: COLORS.danger, align: 'center' } },
      { text: node.byType.fuel > 0 ? node.byType.fuel.toString() : '-', options: { color: COLORS.warning, align: 'center' } },
      { text: node.byType.ammo > 0 ? node.byType.ammo.toString() : '-', options: { color: 'b45309', align: 'center' } },
      { text: node.byType.time > 0 ? node.byType.time.toString() : '-', options: { color: '7c3aed', align: 'center' } },
    ]);
  });

  slide.addTable(tableData, {
    x: 0.5,
    y: 1.1 + yOffset,
    w: 9,
    colW: [3, 1, 1, 1, 1, 1, 1],
    fontSize: 10,
    border: { color: COLORS.border, pt: 0.5 },
    fill: { color: 'ffffff' },
  });
}

function addSuccessAnalysisSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText(`${data.coaName} - Success Analysis`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  if (!data.successAnalysis || data.successAnalysis.totalSuccesses === 0) {
    slide.addText('No successful runs to analyze', {
      x: 0.5,
      y: 2.5 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 14,
      color: COLORS.lightText,
      align: 'center',
    });
    return;
  }

  const sa = data.successAnalysis;

  // Success metrics boxes
  const metrics = [
    {
      label: 'Total Successes',
      value: sa.totalSuccesses.toString(),
      color: COLORS.success,
    },
    {
      label: 'Success Rate',
      value: `${(data.successRate * 100).toFixed(0)}%`,
      color: data.successRate >= 0.7 ? COLORS.success : data.successRate >= 0.4 ? COLORS.warning : COLORS.danger,
    },
    {
      label: 'Avg Time (Success)',
      value: `${sa.avgCompletionTimeOnSuccess.toFixed(1)}h`,
      color: COLORS.secondary,
    },
    {
      label: 'Avg Losses (Success)',
      value: `${sa.avgLossesOnSuccess.toFixed(0)}%`,
      color: sa.avgLossesOnSuccess <= 15 ? COLORS.success : sa.avgLossesOnSuccess <= 30 ? COLORS.warning : COLORS.danger,
    },
  ];

  metrics.forEach((metric, i) => {
    const x = 0.5 + i * 2.4;

    slide.addShape('rect', {
      x,
      y: 1.0 + yOffset,
      w: 2.2,
      h: 1.0,
      fill: { color: COLORS.background },
      line: { color: COLORS.border, width: 1 },
    });

    slide.addText(metric.value, {
      x,
      y: 1.05 + yOffset,
      w: 2.2,
      h: 0.55,
      fontSize: 22,
      bold: true,
      color: metric.color,
      align: 'center',
    });

    slide.addText(metric.label, {
      x,
      y: 1.6 + yOffset,
      w: 2.2,
      h: 0.35,
      fontSize: 9,
      color: COLORS.lightText,
      align: 'center',
    });
  });

  // Success correlations table
  if (sa.successCorrelations && sa.successCorrelations.length > 0) {
    slide.addText('Top Success Correlations', {
      x: 0.5,
      y: 2.2 + yOffset,
      w: 5,
      h: 0.4,
      fontSize: 14,
      bold: true,
      color: COLORS.primary,
    });

    const correlationData: pptxgen.TableRow[] = [
      [
        { text: 'Factor', options: { bold: true, fill: { color: COLORS.success }, color: 'ffffff', fontSize: 9 } },
        { text: 'Correlation', options: { bold: true, fill: { color: COLORS.success }, color: 'ffffff', fontSize: 9 } },
        { text: 'Interpretation', options: { bold: true, fill: { color: COLORS.success }, color: 'ffffff', fontSize: 9 } },
      ],
    ];

    sa.successCorrelations.slice(0, 5).forEach((corr) => {
      const corrColor = corr.correlationStrength > 0.3 ? COLORS.success
        : corr.correlationStrength > 0 ? '22c55e'
        : corr.correlationStrength > -0.3 ? COLORS.warning
        : COLORS.danger;

      correlationData.push([
        { text: corr.factorDisplayName, options: { color: COLORS.text, fontSize: 9 } },
        { text: `${corr.correlationStrength > 0 ? '+' : ''}${(corr.correlationStrength * 100).toFixed(0)}%`, options: { color: corrColor, align: 'center', fontSize: 9 } },
        { text: corr.interpretation.replace(/_/g, ' '), options: { color: COLORS.lightText, fontSize: 8 } },
      ]);
    });

    slide.addTable(correlationData, {
      x: 0.5,
      y: 2.55 + yOffset,
      w: 5,
      colW: [2.2, 1.2, 1.6],
      fontSize: 9,
      border: { color: COLORS.border, pt: 0.5 },
      fill: { color: 'ffffff' },
    });
  }

  // Success insights
  if (sa.successInsights && sa.successInsights.length > 0) {
    slide.addText('Key Success Drivers', {
      x: 5.7,
      y: 2.2 + yOffset,
      w: 4,
      h: 0.4,
      fontSize: 14,
      bold: true,
      color: COLORS.primary,
    });

    const insightsText = sa.successInsights
      .slice(0, 4)
      .map((insight) => ({ text: `• ${insight}\n`, options: { bullet: false } }));

    slide.addText(insightsText, {
      x: 5.7,
      y: 2.55 + yOffset,
      w: 4,
      h: 2.2,
      fontSize: 9,
      color: COLORS.text,
      valign: 'top',
    });
  }
}

function addRecommendationsSlide(
  slide: pptxgen.Slide,
  data: ExportData,
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText(`${data.coaName} - Recommendations`, {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  const recommendations: string[] = [];

  // Generate recommendations based on analysis
  if (data.successRate < 0.5) {
    recommendations.push('Consider significant modifications to increase success probability');
  }
  if (data.avgFriendlyLosses > 30) {
    recommendations.push('High casualty risk - consider additional support assets or alternate approach routes');
  }

  // Add sensitivity-based recommendations
  data.sensitivities
    .filter((s) => s.criticality === 'critical')
    .slice(0, 3)
    .forEach((s) => {
      recommendations.push(`Monitor and plan contingencies for: ${s.variable}`);
    });

  // Add failure mode recommendations
  data.failureModes
    .filter((f) => f.frequency > 0.2)
    .slice(0, 3)
    .forEach((f) => {
      recommendations.push(`Mitigate risk: ${f.description}`);
    });

  // Add insights as recommendations
  data.insights.slice(0, 3).forEach((insight) => {
    if (!recommendations.includes(insight)) {
      recommendations.push(insight);
    }
  });

  if (recommendations.length === 0) {
    slide.addText('No specific recommendations at this time', {
      x: 0.5,
      y: 2.5 + yOffset,
      w: 9,
      h: 0.5,
      fontSize: 14,
      color: COLORS.lightText,
      align: 'center',
    });
    return;
  }

  const recText = recommendations
    .slice(0, 8)
    .map((rec, i) => ({ text: `${i + 1}. ${rec}\n\n`, options: { bullet: false } }));

  slide.addText(recText, {
    x: 0.5,
    y: 1.1 + yOffset,
    w: 9,
    h: 4,
    fontSize: 14,
    color: COLORS.text,
    valign: 'top',
  });
}

function addComparisonTitleSlide(
  slide: pptxgen.Slide,
  coaData: ExportData[],
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText('COA Comparison Analysis', {
    x: 0.5,
    y: 1.5 + yOffset,
    w: 9,
    h: 1,
    fontSize: 36,
    bold: true,
    color: COLORS.primary,
  });

  slide.addText(`Comparing ${coaData.length} Courses of Action`, {
    x: 0.5,
    y: 2.5 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 20,
    color: COLORS.secondary,
  });

  const coaNames = coaData.map((d) => d.coaName).join(', ');
  slide.addText(coaNames, {
    x: 0.5,
    y: 3.2 + yOffset,
    w: 9,
    h: 0.5,
    fontSize: 14,
    color: COLORS.lightText,
  });

  slide.addText(`Generated: ${new Date().toLocaleDateString()}`, {
    x: 0.5,
    y: 4.5 + yOffset,
    w: 9,
    h: 0.4,
    fontSize: 12,
    color: COLORS.lightText,
  });
}

function addComparisonOverviewSlide(
  slide: pptxgen.Slide,
  coaData: ExportData[],
  options: ExportOptions
): void {
  addClassificationBanner(slide, options.classification);

  const yOffset = options.classification ? 0.5 : 0;

  slide.addText('COA Comparison Overview', {
    x: 0.5,
    y: 0.3 + yOffset,
    w: 9,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: COLORS.primary,
  });

  const tableData: pptxgen.TableRow[] = [
    [
      { text: 'COA', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Success Rate', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Avg Time', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Avg Losses', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
      { text: 'Robustness', options: { bold: true, fill: { color: COLORS.primary }, color: 'ffffff' } },
    ],
  ];

  coaData.forEach((data) => {
    const successColor = data.successRate >= 0.7 ? COLORS.success : data.successRate >= 0.4 ? COLORS.warning : COLORS.danger;
    const lossColor = data.avgFriendlyLosses <= 20 ? COLORS.success : data.avgFriendlyLosses <= 40 ? COLORS.warning : COLORS.danger;

    tableData.push([
      { text: data.coaName, options: { color: COLORS.text, bold: true } },
      { text: `${(data.successRate * 100).toFixed(0)}%`, options: { color: successColor, align: 'center' } },
      { text: `${data.avgCompletionTime.toFixed(1)}h`, options: { color: COLORS.text, align: 'center' } },
      { text: `${data.avgFriendlyLosses.toFixed(0)}%`, options: { color: lossColor, align: 'center' } },
      { text: `${(data.robustness * 100).toFixed(0)}%`, options: { color: COLORS.text, align: 'center' } },
    ]);
  });

  slide.addTable(tableData, {
    x: 0.5,
    y: 1.1 + yOffset,
    w: 9,
    colW: [3, 1.5, 1.5, 1.5, 1.5],
    fontSize: 12,
    border: { color: COLORS.border, pt: 0.5 },
    fill: { color: 'ffffff' },
  });

  // Highlight best performing COA
  const bestCOA = coaData.reduce((best, current) =>
    current.successRate > best.successRate ? current : best
  );

  slide.addText(`Recommended: ${bestCOA.coaName} (${(bestCOA.successRate * 100).toFixed(0)}% success rate)`, {
    x: 0.5,
    y: 4.5 + yOffset,
    w: 9,
    h: 0.5,
    fontSize: 14,
    bold: true,
    color: COLORS.success,
  });
}
