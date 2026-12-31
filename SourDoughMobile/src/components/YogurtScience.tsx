import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Spacing, FontSize, BorderRadius, useAppTheme } from '../theme';

interface Props {
  strainInfo?: string;
}

/**
 * Collapsible card on how yogurt cultures work. No health claims: some of the
 * ones it used to make misread or overstated their sources.
 */
export function YogurtScience({ strainInfo }: Props) {
  const { colors } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
      >
        <Text style={[styles.title, { color: colors.espresso }]}>🔬 The Science</Text>
        <Text style={[styles.chevron, { color: colors.muted }]}>
          {expanded ? '▲' : '▼'}
        </Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          {/* Thermophilic vs Mesophilic */}
          <Text style={[styles.subheading, { color: colors.terracotta }]}>
            Thermophilic vs. Mesophilic
          </Text>
          <Text style={[styles.text, { color: colors.muted }]}>
            Yogurt cultures divide into two families based on their preferred
            temperature range:{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Thermophilic (40–45°C):</Text> Streptococcus
            thermophilus + Lactobacillus delbrueckii subsp. bulgaricus form
            the classic yogurt symbiosis. S. thermophilus grows first, consuming
            lactose and producing formate, which stimulates L. bulgaricus.
            L. bulgaricus in turn releases peptides from milk proteins that feed
            S. thermophilus — a true microbial partnership evolved over thousands
            of years of backslopping.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Mesophilic (20–25°C):</Text> Lactococcus
            lactis subsp. lactis/cremoris, Leuconostoc mesenteroides, and
            sometimes Acetobacter species. These are the cultures of northern
            Europe — filmjölk, viili, piimä — adapted to cool Scandinavian
            kitchens. They produce diacetyl (buttery aroma) and exopolysaccharides
            (ropy texture in viili, viscous body in filmjölk).
          </Text>

          {/* This culture's strains */}
          {strainInfo && (
            <>
              <Text style={[styles.subheading, { color: colors.terracotta }]}>
                This culture
              </Text>
              <Text style={[styles.text, { color: colors.muted }]}>
                {strainInfo}
              </Text>
            </>
          )}

          {/* Source */}
          <Text style={[styles.subheading, { color: colors.terracotta }]}>
            Source
          </Text>
          <Text style={[styles.text, { color: colors.lightText }]}>
            Tamime &amp; Robinson, "Tamime and Robinson's Yoghurt" (2007)
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  title: {
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  chevron: {
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  subheading: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  text: {
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
});
