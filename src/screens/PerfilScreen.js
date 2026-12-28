import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PerfilScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Perfil</Text>
        <Text style={styles.subtitle}>Objetivos e definições</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>O que vai entrar aqui</Text>
          <Text style={styles.item}>• País selecionado (define a pesquisa de produtos)</Text>
          <Text style={styles.item}>• Metas diárias de calorias e macros</Text>
          <Text style={styles.item}>• Supermercado preferido e orçamento semanal</Text>
          <Text style={styles.item}>• Ligação à app Saúde (Apple Health, via TestFlight/EAS Build)</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, paddingBottom: 32 },
  title: { color: '#F8FAFC', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 16 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  item: { color: '#CBD5E1', fontSize: 14, lineHeight: 22, marginBottom: 4 },
});
