function result = radar_reference(folder)
% RADAR_REFERENCE MATLAB 离线工作台。无需专用工具箱。
% 直接运行 radar_reference 生成相干单点回波并自行回放。
% 运行 radar_reference('radar-output') 可读取 Python 输出的同一份 I/Q。
create_capture = nargin == 0;
if create_capture
    folder = 'matlab-radar-output';
end
if ~exist(folder,'dir'), mkdir(folder); end
if create_capture
    m = struct('format','RadarLab-IQ-v1','pulse_count',32,'samples_per_pulse',64, ...
        'sampling_Hz',1e8,'repetition_Hz',400,'carrier_Hz',24e9,'propagation_m_s',3e8, ...
        'window_start_s',0,'template_samples',6,'axes',{{'pulse','fast_time'}}, ...
        'data_type','little-endian-float32-IQ','amplitude_unit','normalized','positive_speed','approaching');
    r0 = 12; v = 0.625;
    n = (0:m.samples_per_pulse-1)';
    iq = complex(zeros(m.samples_per_pulse,m.pulse_count));
    for p = 0:m.pulse_count-1
        r = r0-v*p/m.repetition_Hz;
        delay = 2*r/m.propagation_m_s*m.sampling_Hz;
        iq(:,p+1) = (12/r)^2*exp(-1i*4*pi*r*m.carrier_Hz/m.propagation_m_s)*pulse(n-delay);
    end
    file = fopen(fullfile(folder,'iq.f32'),'w','ieee-le');
    fwrite(file,[real(iq(:)).'; imag(iq(:)).'],'single');
    fclose(file);
    store_json(folder,'meta.json',m);
    store_json(folder,'truth.json',struct('range_first_pulse_m',r0,'velocity_m_s',v));
end

m = jsondecode(fileread(fullfile(folder,'meta.json')));
assert(strcmp(m.format,'RadarLab-IQ-v1') && strcmp(m.data_type,'little-endian-float32-IQ'));
assert(isequal(string(m.axes(:)),["pulse"; "fast_time"]) && m.template_samples == 6);
file = fopen(fullfile(folder,'iq.f32'),'r','ieee-le');
assert(file ~= -1,'找不到 iq.f32');
[raw,count] = fread(file,Inf,'single=>double');
fclose(file);
assert(count == 2*m.samples_per_pulse*m.pulse_count,'I/Q 长度与元数据不符');
iq = reshape(complex(raw(1:2:end),raw(2:2:end)),m.samples_per_pulse,m.pulse_count);
template = pulse((0:m.template_samples-1)');
matched = conv2(iq,conj(flipud(template)),'valid')/sum(abs(template).^2);
power = abs(fftshift(fft(matched,[],2),2)/m.pulse_count).^2;
range_axis = ((0:size(power,1)-1)/m.sampling_Hz+m.window_start_s)*m.propagation_m_s/2;
velocity_axis = (-floor(m.pulse_count/2):ceil(m.pulse_count/2)-1)*m.repetition_Hz/m.pulse_count ...
    *m.propagation_m_s/(2*m.carrier_Hz);
[value,index] = max(power(:));
[rindex,vindex] = ind2sub(size(power),index);
result = struct('range_m',range_axis(rindex),'velocity_m_s',velocity_axis(vindex),'peak_power',value);
store_json(folder,'matlab_estimate.json',result);
disp(result);

assert(max(abs(fft([1 0 -1 0])-[0 2 0 2])) < 1e-12);
figure('Name','小车复包络与处理结果');
subplot(2,2,1); plot(real(iq(:,1))); hold on; plot(imag(iq(:,1))); legend('I','Q');
xlabel('快时间样本'); ylabel('归一化幅度');
subplot(2,2,2); imagesc(velocity_axis,range_axis,10*log10(max(power,1e-12))); axis xy; colorbar;
xlabel('靠近速度 (m/s)'); ylabel('距离 (m)'); title('归一化功率 (dB)');
subplot(2,2,3); plot(range_axis,power(:,vindex)); xlabel('距离 (m)'); ylabel('归一化功率');
subplot(2,2,4); plot(velocity_axis,power(rindex,:)); xlabel('靠近速度 (m/s)'); ylabel('归一化功率');
end

function z = pulse(u)
z = zeros(size(u));
active = (u >= 0 & u < 6);
z(active) = sin(pi*u(active)/6).^2 .* exp(1i*2*pi*u(active).^2/32);
end

function store_json(folder,name,obj)
file = fopen(fullfile(folder,name),'w');
assert(file ~= -1,'无法写入输出目录');
fwrite(file,jsonencode(obj),'char');
fclose(file);
end
