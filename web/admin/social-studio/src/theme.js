import { createTheme } from '@mui/material/styles'

export const pinsetTheme = createTheme({
  cssVariables: {
    colorSchemeSelector: 'data-theme'
  },
  defaultColorScheme: 'dark',
  shape: {
    borderRadius: 10
  },
  typography: {
    fontFamily: 'manrope, system-ui, -apple-system, "Segoe UI", sans-serif',
    h5: {
      fontFamily: 'newsreader, Georgia, serif',
      fontWeight: 500,
      letterSpacing: '-0.02em'
    },
    h6: {
      fontFamily: 'newsreader, Georgia, serif',
      fontWeight: 500,
      letterSpacing: '-0.015em'
    },
    button: {
      textTransform: 'none',
      fontWeight: 700
    }
  },
  colorSchemes: {
    dark: {
      palette: {
        primary: {
          main: '#f3bc74',
          light: '#f7d19b',
          dark: '#d49b4e',
          contrastText: '#162820'
        },
        secondary: {
          main: '#78ad52',
          light: '#9cc87b',
          dark: '#588639',
          contrastText: '#0f1f1a'
        },
        warning: {
          main: '#d97d38',
          contrastText: '#1a120a'
        },
        error: {
          main: '#d66858',
          contrastText: '#ffffff'
        },
        success: {
          main: '#78ad52',
          contrastText: '#0e1f17'
        },
        background: {
          default: '#0c1915',
          paper: '#142721'
        },
        text: {
          primary: '#f8f1df',
          secondary: '#afc2b6'
        },
        divider: 'rgba(255, 255, 255, 0.12)'
      }
    },
    light: {
      palette: {
        primary: {
          main: '#8a5d1f',
          light: '#b37e34',
          dark: '#674312',
          contrastText: '#fffaf0'
        },
        secondary: {
          main: '#48752c',
          light: '#649844',
          dark: '#31541c',
          contrastText: '#f8fff2'
        },
        warning: {
          main: '#b85c1b',
          contrastText: '#ffffff'
        },
        error: {
          main: '#b43f31',
          contrastText: '#ffffff'
        },
        success: {
          main: '#48752c',
          contrastText: '#ffffff'
        },
        background: {
          default: '#f5eedc',
          paper: '#fdf9ef'
        },
        text: {
          primary: '#1b2e26',
          secondary: '#4d6156'
        },
        divider: 'rgba(27, 46, 38, 0.14)'
      }
    }
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true
      },
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 10,
          whiteSpace: 'nowrap'
        },
        sizeSmall: {
          minHeight: 36,
          paddingInline: 12
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 650
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none'
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 48,
          fontWeight: 700,
          fontSize: '0.9rem'
        }
      }
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          '&:before': { display: 'none' }
        }
      }
    },
    MuiDataGrid: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          fontSize: '0.86rem',
          borderColor: 'var(--mui-palette-divider)',
          backgroundColor: 'var(--mui-palette-background-paper)'
        },
        columnHeaders: {
          fontWeight: 750
        },
        cell: {
          display: 'flex',
          alignItems: 'center'
        }
      }
    }
  }
})
