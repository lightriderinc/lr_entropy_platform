/**
 * The Entropy quickstart notebook for the Developers page's Google Colab tab.
 *
 * It lives with the other Light Rider notebooks, in docs/notebooks on the
 * `main` branch of lightriderinc/lr_quantum_platform (a public repo), and is
 * linked the same way the Quantum platform links its notebooks (its
 * src/lib/colab.ts). Colab loads it straight from GitHub, so it only opens
 * once it is on main there. Its cells mirror the Colab snippets in
 * ./snippets.ts: change both together.
 */
export const COLAB_NOTEBOOK_BRANCH = "main";

export const COLAB_NOTEBOOKS_BASE_URL = `https://colab.research.google.com/github/lightriderinc/lr_quantum_platform/blob/${COLAB_NOTEBOOK_BRANCH}/docs/notebooks`;

export const ENTROPY_QUICKSTART_COLAB_URL = `${COLAB_NOTEBOOKS_BASE_URL}/entropy-quickstart.ipynb`;
