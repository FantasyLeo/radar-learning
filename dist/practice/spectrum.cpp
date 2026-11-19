// E4 cross-language baseline. Unscaled forward DFT with a 1e-12 error tolerance.
#include <array>
#include <cmath>
#include <complex>
#include <iostream>

int main() {
    using Complex = std::complex<double>;
    const std::array<Complex, 4> input = {1.0, 0.0, -1.0, 0.0};
    const std::array<Complex, 4> expected = {0.0, 2.0, 0.0, 2.0};
    const double pi = std::acos(-1.0);
    std::cout << "frequency_bin,real,imaginary,absolute_error\n";
    for (std::size_t k = 0; k < input.size(); ++k) {
        Complex sum = 0;
        for (std::size_t n = 0; n < input.size(); ++n) {
            const double phase = -2.0 * pi * k * n / input.size();
            sum += input[n] * std::polar(1.0, phase);
        }
        const double error = std::abs(sum - expected[k]);
        std::cout << k << ',' << sum.real() << ',' << sum.imag() << ',' << error << '\n';
        if (error > 1e-12) return 1;
    }
    return 0;
}
